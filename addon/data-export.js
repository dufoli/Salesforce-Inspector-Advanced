/* global React ReactDOM */
import {sfConn, apiVersion} from "./inspector.js";
import {PageHeader} from "./page-header.js";
/* global initButton */
import {Enumerable, DescribeInfo, copyToClipboard, s, soqlString, tableToHtml, recordTableToArray} from "./data-load.js";
import {csvParse} from "./csv-parse.js";
import {QueryHistory, HistoryBox} from "./history-box.js";
import {Editor, EditHistory} from "./editor.js";
import {ScrollTable, TableModel, RecordTable} from "./record-table.js";
import {AIAssistant} from "./ai-assistant.js";
import {parseTransferQuery} from "./transfer-plan.js";

class Model {
  constructor({sfHost, args}) {
    this.sfHost = sfHost;
    this.tableModel = new TableModel(sfHost, this.didUpdate.bind(this));
    this.resultTableCallback = (d) => this.tableModel.dataChange(d);
    this.editor = null;
    this.editHistory = new EditHistory();
    this.initialQuery = "";
    this.describeInfo = new DescribeInfo(this.spinFor.bind(this), () => {
      this.editorAutocompleteHandler({newDescribe: true});
      this.didUpdate();
    });
    this.spinnerCount = 0;
    this.showHelp = false;
    this.showVariable = false;
    this.variableData = [];
    this.variableDataError = "";
    this.batchSize = 1;
    this.queryAll = false;
    this.queryTooling = false; // Keep for backward compatibility
    this.apiType = "query"; // "query", "tooling", or "bulk"
    this.bulkJobId = null;
    this.bulkJobStatus = null;
    this.bulkPollInterval = null;
    this.autocompleteResults = {sobjectName: "", title: "\u00A0", results: []};
    this.isWorking = false;
    this.exportStatus = "Ready";
    this.exportError = null;
    this.exportedData = null;
    function compare(a, b) {
      if (b.name) {
        return (a.name == b.name || a.query.startsWith(b.name + ":"));
      }
      if (a.name) {
        return false;
      }
      return (
        (a.query == b.query
          && a.useToolingApi == b.useToolingApi
          && (a.apiType || (a.useToolingApi ? "tooling" : "query")) == (b.apiType || (b.useToolingApi ? "tooling" : "query"))
        )
      );
    }
    function sort(a, b) {
      if (!!a.name !== !!b.name) {
        return a.name ? 1 : -1;
      }
      return (a.query > b.query) ? 1 : ((b.query > a.query) ? -1 : 0);
    }
    this.queryHistory = new QueryHistory("insextQueryHistory", 100, compare, sort);
    this.selectedHistoryEntry = null;
    this.savedHistory = new QueryHistory("insextSavedQueryHistory", 50, compare, sort);
    //renaming or tagging a query in a previous version stored its display object, with the query in value and no query: repair these entries
    for (let history of [this.queryHistory, this.savedHistory]) {
      let list = history.list
        .map(entry => (typeof entry.query != "string" && typeof entry.value == "string" ? this.toStoredQuery(entry, entry) : entry))
        .filter(entry => typeof entry.query == "string");
      if (list.length != history.list.length || list.some((entry, index) => entry !== history.list[index])) {
        localStorage[history.storageKey] = JSON.stringify(list);
        history.list = list;
      }
    }
    this.selectedSavedEntry = null;
    this.expandAutocomplete = false;
    this.expandSavedOptions = false;
    this.resultsFilter = "";
    this.resultsFilterOperator = "contains";
    this.resultsFilterField = "";
    this.displayPerformance = localStorage.getItem("displayQueryPerformance") !== "false"; // default to true
    this.autoSelectFirstSuggestion = localStorage.getItem("autoSelectFirstSuggestion") === "true"; // default to false
    this.performancePoints = [];
    this.startTime = null;
    this.lastStartTime = null;
    this.totalTime = 0;
    this.autocompleteState = "";
    this.autocompleteProgress = {};
    this.exportProgress = {};
    this.exportStopped = false;
    this.queryName = "";
    this.suggestionTop = 0;
    this.suggestionLeft = 0;
    this.columnIndex = {fields: []};
    this.activeSuggestion = this.autoSelectFirstSuggestion ? 0 : -1;
    this.autocompleteResultBox = null;
    // with auto-select, suggestions are only shown on demand (Ctrl+Space) so typing never selects one by accident
    this.displaySuggestion = !this.autoSelectFirstSuggestion;
    this.clientId = localStorage.getItem(sfHost + "_clientId") ? localStorage.getItem(sfHost + "_clientId") : "";
    this.aiAssistant = new AIAssistant();
    this.aiGenerating = false;
    this.aiError = null;
    let queryTemplatesRawValue = localStorage.getItem("queryTemplates");
    if (queryTemplatesRawValue) {
      try {
        this.queryTemplates = JSON.parse(queryTemplatesRawValue);
      } catch (err) {
        //try old format which do not support comments
        this.queryTemplates = queryTemplatesRawValue.split("//");
      }
    } else {
      this.queryTemplates = [
        "SELECT Id FROM ",
        "SELECT Id FROM WHERE",
        "SELECT Id FROM WHERE IN",
        "SELECT Id FROM WHERE LIKE",
        "SELECT Id FROM WHERE ORDER BY",
        "FIND {} IN Name Fields RETURNING Account(Name)",
        "{ uiapi { query { Account { edges { node { Name { value } } } } } } }"
      ];
    }


    if (args.has("query")) {
      this.initialQuery = args.get("query");
      this.queryTooling = args.has("useToolingApi");
      if (args.has("useToolingApi")) {
        this.apiType = "tooling";
      }
    } else if (this.queryHistory.list[0]) {
      this.initialQuery = this.queryHistory.list[0].query;
      this.queryTooling = this.queryHistory.list[0].useToolingApi;
      this.apiType = this.queryHistory.list[0].useToolingApi ? "tooling" : "query";
    } else {
      this.initialQuery = "SELECT Id FROM Account LIMIT 200";
      this.queryTooling = false;
      this.apiType = "query";
    }

    if (args.has("error")) {
      this.exportError = args.get("error") + " " + args.get("error_description");
    }
  }

  updatedExportedData() {
    this.resultTableCallback(this.exportedData);
  }
  setResultsFilter(value) {
    this.resultsFilter = value;
    if (this.exportedData == null) {
      return;
    }
    // Recalculate visibility
    this.exportedData.updateVisibility({field: this.resultsFilterField, operator: this.resultsFilterOperator, value: this.resultsFilter});
    this.updatedExportedData();
  }
  setQueryName(value) {
    this.queryName = value;
  }
  setEditor(editor) {
    this.editor = editor;
    editor.value = this.initialQuery;
    this.editHistory.attach(editor);
    this.initialQuery = null;
  }
  toggleHelp() {
    this.showHelp = !this.showHelp;
  }
  toggleVariable() {
    this.showVariable = !this.showVariable;
  }
  setVariableData(text) {
    try {
      //only get first column for cell
      this.variableData = csvParse(text, "\t").map(c => c[0]);
    } catch (e) {
      this.variableDataError = "Error: " + e.message;
      return;
    }
  }
  batchSizeError() {
    if (!(+this.batchSize > 0)) { // This also handles NaN
      return "Error: Must be a positive number";
    }
    return "";
  }
  toggleExpand() {
    this.expandAutocomplete = !this.expandAutocomplete;
  }
  toggleSavedOptions() {
    this.expandSavedOptions = !this.expandSavedOptions;
  }
  showDescribeUrl() {
    let args = new URLSearchParams();
    args.set("host", this.sfHost);
    args.set("objectType", this.autocompleteResults.sobjectName);
    if (this.queryTooling) {
      args.set("useToolingApi", "1");
    }
    return "inspect.html?" + args;
  }
  selectHistoryEntry() {
    if (this.selectedHistoryEntry != null) {
      this.editor.value = this.selectedHistoryEntry.query;
      this.editHistory.record();
      this.queryTooling = this.selectedHistoryEntry.useToolingApi;
      this.apiType = this.selectedHistoryEntry.apiType || (this.selectedHistoryEntry.useToolingApi ? "tooling" : "query");
      this.editorAutocompleteHandler();
      this.selectedHistoryEntry = null;
    }
  }
  selectQuery(val) {
    this.editor.value = val.value.trimStart();
    this.queryTooling = val.useToolingApi;
    this.apiType = val.apiType || (val.useToolingApi ? "tooling" : "query");
    this.queryName = val.name ?? "";
    this.editHistory.record();
    this.editor.focus();
    let indexPos = this.editor.value.toLowerCase().indexOf("from ");
    if (indexPos !== -1) {
      this.editor.setRangeText("", indexPos + 5, indexPos + 5, "end");
    }
  }
  initPerf() {
    if (!this.displayPerformance) {
      return;
    }
    this.performancePoints = [];
    this.startTime = performance.now();
    this.lastStartTime = this.startTime;
  }
  markPerf() {
    if (!this.displayPerformance) {
      return;
    }
    const now = performance.now();
    const perfPoint = now - this.lastStartTime;
    this.lastStartTime = now;
    this.performancePoints.push(perfPoint);
    this.totalTime = now - this.startTime;
  }
  perfStatus() {
    if (!this.displayPerformance || !this.startTime || this.performancePoints.length === 0) {
      return null;
    }
    const batches = this.performancePoints.length;
    let batchStats = "";
    let batchCount = "";
    if (batches > 1) {
      const avgTime = this.performancePoints.reduce((a, b) => a + b, 0) / batches;
      const maxTime = Math.max(...this.performancePoints);
      const minTime = Math.min(...this.performancePoints);
      const avg = `Avg ${avgTime.toFixed(1)}ms`;
      const max = `Max ${maxTime.toFixed(1)}ms`;
      const min = `Min ${minTime.toFixed(1)}ms`;
      batchStats = `Batch Performance: ${avg}, ${min}, ${max}`;
      batchCount = `${batches} Batches / `;
    }
    return {text: `${batchCount}${this.totalTime.toFixed(1)}ms`, batchStats};
  }
  clearHistory() {
    this.queryHistory.clear();
  }
  selectSavedEntry() {
    if (this.selectedSavedEntry != null) {
      //old format
      let delimitermatch = this.selectedSavedEntry.query.match(/:\s*(select|find)[\S\s]*$/i);
      if (delimitermatch) {
        this.queryName = this.selectedSavedEntry.query.substring(0, delimitermatch.index);
        this.editor.value = this.selectedSavedEntry.query.substring(delimitermatch.index + 1);
        this.editHistory.record();
      } else {
        this.editor.value = this.selectedSavedEntry.query;
        this.editHistory.record();
        if (this.selectedSavedEntry.name) {
          this.queryName = this.selectedSavedEntry.name;
        } else {
          this.queryName = "";
        }
      }
      this.queryTooling = this.selectedSavedEntry.useToolingApi;
      this.apiType = this.selectedSavedEntry.apiType || (this.selectedSavedEntry.useToolingApi ? "tooling" : "query");
      this.editorAutocompleteHandler();
      this.selectedSavedEntry = null;
    }
  }
  clearSavedHistory() {
    this.savedHistory.clear();
  }
  addToHistory() {
    this.savedHistory.add({query: this.editor.value, name: this.queryName, useToolingApi: this.queryTooling, apiType: this.apiType, tags: []});
  }
  removeFromHistory() {
    this.savedHistory.remove({query: this.editor.value, name: this.queryName, useToolingApi: this.queryTooling, apiType: this.apiType});
  }
  autocompleteReload() {
    this.describeInfo.reloadAll();
  }
  canCopy() {
    return this.exportedData != null;
  }
  canDelete() {
    //In order to allow deletion, we should have at least 1 element and the Id field should have been included in the query
    return this.exportedData
          && (this.exportedData.countOfVisibleRecords === null /* no filtering has been done yet*/ || this.exportedData.countOfVisibleRecords > 0)
          && this.exportedData.records.length < 20001 && !this.exportStatus.includes("Exporting") && this.exportedData?.table?.at(0)?.find(header => header.toLowerCase() === "id");
  }
  copyAsExcel() {
    let csv = this.exportedData.csvSerialize("\t");
    let html = null;
    //countOfVisibleRecords is null until the results are filtered or sorted
    if ((this.exportedData.countOfVisibleRecords ?? this.exportedData.records.length) <= 1000) {
      let tableArray = recordTableToArray(this.exportedData);
      html = tableArray ? tableToHtml(tableArray) : null;
    }
    copyToClipboard(csv, html);
  }
  copyAsCsv() {
    let separator = getSeparator();
    let csv = this.exportedData.csvSerialize(separator);
    let html = null;
    //countOfVisibleRecords is null until the results are filtered or sorted
    if ((this.exportedData.countOfVisibleRecords ?? this.exportedData.records.length) <= 1000) {
      let tableArray = recordTableToArray(this.exportedData);
      html = tableArray ? tableToHtml(tableArray) : null;
    }
    copyToClipboard(csv, html);
  }
  downloadCsv() {
    let separator = getSeparator();
    let downloadLink = document.createElement("a");
    const date = new Date();
    const timestamp = date.toISOString().replace(/[^0-9]/g, "");
    downloadLink.download = `export${timestamp}.csv`;
    let BOM = "\uFEFF";
    let bb = new Blob([BOM, this.exportedData.csvSerialize(separator)], {type: "text/csv;charset=utf-8"});
    downloadLink.href = window.URL.createObjectURL(bb);
    downloadLink.click();
  }
  copyAsJson() {
    copyToClipboard(JSON.stringify(this.exportedData.records, null, "  "));
  }
  deleteRecords(e) {
    let data = this.exportedData.csvIdSerialize(getSeparator());
    let encodedData = window.btoa(data);

    let args = new URLSearchParams();
    args.set("host", this.sfHost);
    args.set("data", encodedData);
    if (this.queryTooling) args.set("apitype", "Tooling");

    window.open("data-import.html?" + args, getLinkTarget(e));
  }
  canTransfer() {
    return this.canCopy() && !this.isSearchMode() && !this.isGraphMode() && this.apiType === "query" && !this.queryTooling;
  }
  // Opens Data Transfer with the object and filter of the main query, and its subqueries as checked relationships
  transferRecords(e) {
    let args = new URLSearchParams();
    args.set("host", this.sfHost);
    let parsed = parseTransferQuery(this.cleanupQuery(this.editor.value, this));
    if (parsed) {
      args.set("sobject", parsed.sobject);
      args.set("filter", parsed.filter);
      args.set("relationships", parsed.relationships.join(","));
    }
    window.open("data-transfer.html?" + args, getLinkTarget(e));
  }
  getQueryMethod() {
    if (this.isSearchMode()) {
      return "search";
    } else if (this.isGraphMode()) {
      return "graphql";
    } else if (this.apiType === "bulk") {
      return "bulk"; // Special handling for bulk
    } else if (this.apiType === "tooling" || this.queryTooling) {
      return "tooling/query";
    } else if (this.queryAll) {
      return "queryAll";
    } else {
      return "query";
    }
  }
  isGraphMode() {
    //if query start with "f" like "find" instead of "select"
    return this.editor != null && this.editor.value != null ? this.editor.value.trim().toLowerCase().startsWith("{") : false;
  }
  isSearchMode() {
    //if query start with "f" like "find" instead of "select"
    return this.editor != null && this.editor.value != null ? this.editor.value.trim().toLowerCase().startsWith("f") : false;
  }
  /**
   * Notify React that we changed something, so it will rerender the view.
   * Should only be called once at the end of an event or asynchronous operation, since each call can take some time.
   * All event listeners (functions starting with "on") should call this function if they update the model.
   * Asynchronous operations should use the spinFor function, which will call this function after the asynchronous operation completes.
   * Other functions should not call this function, since they are called by a function that does.
   * @param cb A function to be called once React has processed the update.
   */
  didUpdate(cb) {
    if (this.reactCallback) {
      this.reactCallback(cb);
    }
    if (this.testCallback) {
      this.testCallback();
    }
  }
  /**
   * Show the spinner while waiting for a promise.
   * didUpdate() must be called after calling spinFor.
   * didUpdate() is called when the promise is resolved or rejected, so the caller doesn't have to call it, when it updates the model just before resolving the promise, for better performance.
   * @param promise The promise to wait for.
   */
  spinFor(promise) {
    this.spinnerCount++;
    promise
      .catch(err => {
        console.error("spinFor", err);
      })
      .then(() => {
        this.spinnerCount--;
        this.didUpdate();
      })
      .catch(err => console.log("error handling failed", err));
  }

  showSuggestion(force) {
    if (this.autoSelectFirstSuggestion && !force) {
      return;
    }
    this.displaySuggestion = true;
    this.activeSuggestion = this.autoSelectFirstSuggestion ? 0 : -1;
    this.editorAutocompleteHandler({newDescribe: true});
    this.didUpdate();
  }
  hideSuggestion() {
    this.displaySuggestion = false;
    this.didUpdate();
  }
  nextSuggestion() {
    if (this.autocompleteResults.results.length == 0) {
      return false;
    }
    if (this.activeSuggestion < this.autocompleteResults.results.length - 1) {
      this.activeSuggestion++;
    } else {
      this.activeSuggestion = 0;
    }
    let scrolltop = (this.activeSuggestion * 22) - 100; //(half of total)
    this.autocompleteResultBox.scrollTop = scrolltop > 0 ? scrolltop : 0;
    this.didUpdate();
    return true;
  }
  previousSuggestion() {
    if (this.autocompleteResults.results.length == 0) {
      return false;
    }
    if (this.activeSuggestion > 0) {
      this.activeSuggestion--;
    } else {
      this.activeSuggestion = this.autocompleteResults.results.length - 1;
    }
    let scrolltop = (this.activeSuggestion * 22) - 100; //(half of total)
    this.autocompleteResultBox.scrollTop = scrolltop > 0 ? scrolltop : 0;
    this.didUpdate();
    return true;
  }
  selectSuggestion() {
    if (!this.autocompleteResults || !this.autocompleteResults.results || this.autocompleteResults.results.length == 0) {
      this.editorAutocompleteHandler({ctrlSpace: true});
      return;
    }
    let selStart = this.editor.selectionStart;
    let selEnd = this.editor.selectionEnd;
    let searchTerm;
    if (selStart != selEnd) {
      searchTerm = this.editor.value.substring(selStart, selEnd);
    } else if (this.autocompleteResults.isFieldValue) {
      searchTerm = this.editor.value.substring(0, selEnd).match(/[^,=<>(\s']*$/i)[0];
      selStart -= searchTerm.length;
      //include open quote in selection
      if (this.editor.value.substring(0, selStart).endsWith("'")) {
        searchTerm = "'" + searchTerm;
        selStart--;
      }
      if (selEnd < this.editor.value.length && this.editor.value.charAt(selEnd) == "'") {
        searchTerm = searchTerm + "'";
        selEnd++;
      }
    } else {
      searchTerm = this.editor.value.substring(0, selStart).match(/[a-zA-Z0-9_.]*$/)[0];
    }
    selStart = selEnd - searchTerm.length;
    let ar = this.autocompleteResults.results;
    if (this.autocompleteResults.isField && this.activeSuggestion == -1) {
      ar = ar
        .filter(r => r.autocompleteType == "fieldName")
        .map((r, i, l) => this.autocompleteResults.contextPath + r.value + (i != l.length - 1 ? r.suffix : ""));
      if (ar.length > 0) {
        this.editor.focus();
        this.applyEdit(ar.join(""), selStart, selEnd, "end");
      }
      return;
    }
    if (this.autocompleteResults.isFieldValue && this.activeSuggestion == -1) {
      this.suggestFieldValues();
      return;
    }

    //by default auto complete the first item
    let idx = this.activeSuggestion > -1 ? this.activeSuggestion : 0;

    this.editor.focus();
    if (ar[idx].nestOffset != null) {
      // GraphQL nesting suggestions (e.g. "uiapi { }") insert an already-closed pair and place the
      // caret just inside it, since setRangeText below does not trigger the editor's key-press
      // driven bracket auto-pairing the way an actual "{" keystroke would.
      let contextPath = this.autocompleteResults.contextPath ? this.autocompleteResults.contextPath : "";
      this.applyEdit(contextPath + ar[idx].value + ar[idx].suffix, selStart, selEnd, "end");
      let caretPos = selStart + contextPath.length + ar[idx].nestOffset;
      this.editor.setSelectionRange(caretPos, caretPos);
      this.activeSuggestion = this.autoSelectFirstSuggestion ? 0 : -1;
      this.editorAutocompleteHandler();
      return;
    }
    this.applyEdit((this.autocompleteResults.contextPath ? this.autocompleteResults.contextPath : "") + ar[idx].value + ar[idx].suffix, selStart, selEnd, "end");
    if (ar[idx].value.startsWith("FIELDS") && !this.editor.value.toLowerCase().includes("limit")) {
      this.editor.value += " LIMIT 200";
    }
    if (this.autoSelectFirstSuggestion) {
      // the first suggestion is always active, so keeping the list open would make Enter/Tab keep selecting,
      // except when traversing a relationship ("Account.") where the next field is expected
      this.displaySuggestion = this.editor.value.substring(0, this.editor.selectionStart).endsWith(".");
    }
    this.activeSuggestion = this.autoSelectFirstSuggestion ? 0 : -1;
    this.editorAutocompleteHandler();
  }
  setSuggestionPosition(top, left){
    if (this.suggestionTop == top && this.suggestionLeft == left) {
      return;
    }
    this.suggestionTop = top;
    this.suggestionLeft = left;
    this.didUpdate();
  }
  autocompleteClick({link, reload}, suggestionIndex) {
    console.log("autocompleteClick");
    if (reload) {
      console.log("reload");
      this.autocompleteReload();
    } else if (link){
      console.log("link");
      window.open(link, "_blank");
    } else {
      this.activeSuggestion = suggestionIndex;
      this.selectSuggestion();
      // vm.editor.focus();
      // vm.applyEdit(value + suffix, selStart, selEnd, "end");
      // vm.editorAutocompleteHandler();
    }
  }
  /**
   * SOSL query autocomplete handling.
   * Put caret at the end of a word or select some text to autocomplete it.
   * Searches for both label and API name.
   * Autocompletes sobject names after the "from" keyword.
   * Autocompletes field names, if the "from" keyword exists followed by a valid object name.
   * Supports relationship fields.
   * Autocompletes field values (picklist values, date constants, boolean values).
   * Autocompletes any textual field value by performing a Salesforce API query when Ctrl+Space is pressed.
   * Inserts all autocomplete field suggestions when Ctrl+Space is pressed.
   * Supports subqueries in where clauses, but not in select clauses.
   */
  searchAutocompleteHandler(e = {}) {
    //TODO MOVE TO tokenizer / lexer implem and so on for SOQL
    /*
    * search object after IN
    * keyword and format :
    * FIND {SearchQuery}
    * [ IN [ALL FIELDS|NAME FIELDS|EMAIL FIELDS|PHONE FIELDS|SIDEBAR FIELDS] ]
    * [ RETURNING objectType([[field] [ toLabel(fields)] [convertCurrency(Amount)] [FORMAT()], ]
    *     WHERE ...
    *     ORDER BY fieldOrderByList
    *     LIMIT number_of_rows_to_return
    *     OFFSET number_of_rows_to_skip)],...
    * [ WITH  DIVISION = 'myDiv' ]
    * [ WITH DATA CATEGORY field [AT|ABOVE|BELOW|ABOVE_OR_BELOW] AND... ]
    * [ WITH HIGHLIGHT]
    * [ WITH SNIPPET[(target_length=n)] ]
    * [ WITH NETWORK [IN ('XX',...)|= 'XX'] ]
    * [ WITH PricebookId = 'XX']
    * [ WITH METADATA ='LABELS' ]
    * [ LIMIT n ]
    *
    */
    let vm = this; // eslint-disable-line consistent-this
    let query = vm.editor.value;
    let selStart = vm.editor.selectionStart;
    let selEnd = vm.editor.selectionEnd;
    let ctrlSpace = e.ctrlSpace;
    let beforeSel = query.substring(0, selStart);
    let searchTerm = selStart != selEnd
      ? query.substring(selStart, selEnd)
      : beforeSel.match(/[a-zA-Z0-9_]*$/)[0];
    selStart = selEnd - searchTerm.length;

    //kind of tokenizer/lexer by advancing step by step
    //STEP 1 FIND
    beforeSel = beforeSel.trim();
    if (!beforeSel || !beforeSel.toUpperCase().startsWith("FIND")) {
      vm.autocompleteResults = {
        sobjectName: "",
        title: "Suggestions:",
        results: [{value: "FIND", title: "FIND", suffix: " ", rank: 1, autocompleteType: "keyword", dataType: ""}]
      };
      return;
    }
    beforeSel = beforeSel.substring(4);
    beforeSel = beforeSel.trim();
    //STEP 2 {[\(|\)|OR|AND|NOT|\s|XXXX]}
    if (!beforeSel || !beforeSel.trim().startsWith("{")) {
      vm.autocompleteResults = {
        sobjectName: "",
        title: "Suggestions:",
        results: [{value: "{", title: "{", suffix: "", rank: 1, autocompleteType: "keyword", dataType: ""}]
      };
      return;
    }
    beforeSel = beforeSel.substring(1);
    beforeSel = beforeSel.trim();
    //skip escaped }
    while (beforeSel.indexOf("\\}") > -1 && beforeSel.indexOf("}") > beforeSel.indexOf("\\}")) {
      beforeSel = beforeSel.substring(beforeSel.indexOf("\\}") + 2);
      beforeSel = beforeSel.trim();
    }
    if (!beforeSel || beforeSel.indexOf("}") == -1) {
      vm.autocompleteResults = {
        sobjectName: "",
        title: "keyword or boolean suggestions:",
        results: [{value: "AND", title: "AND", suffix: "", rank: 1, autocompleteType: "keyword", dataType: ""},
          {value: "OR", title: "OR", suffix: "", rank: 1, autocompleteType: "keyword", dataType: ""},
          {value: "NOT", title: "NOT", suffix: "", rank: 1, autocompleteType: "keyword", dataType: ""}]
      };
      return;
    }
    beforeSel = beforeSel.substring(beforeSel.indexOf("}") + 1);
    beforeSel = beforeSel.trim();
    let keywords = [{value: "IN", title: "IN", suffix: " ", rank: 1, autocompleteType: "keyword", dataType: ""},
      {value: "RETURNING", title: "RETURNING", suffix: " ", rank: 1, autocompleteType: "keyword", dataType: ""},
      {value: "WITH DIVISION", title: "WITH DIVISION", suffix: " ", rank: 1, autocompleteType: "keyword", dataType: ""},
      {value: "WITH DATA CATEGORY", title: "WITH DATA CATEGORY", suffix: " ", rank: 1, autocompleteType: "keyword", dataType: ""},
      {value: "WITH HIGHLIGHT", title: "WITH HIGHLIGHT", suffix: " ", rank: 1, autocompleteType: "keyword", dataType: ""},
      {value: "WITH SNIPPET", title: "WITH SNIPPET", suffix: " ", rank: 1, autocompleteType: "keyword", dataType: ""},
      {value: "WITH NETWORK", title: "WITH NETWORK", suffix: " ", rank: 1, autocompleteType: "keyword", dataType: ""},
      {value: "WITH PricebookId", title: "WITH PricebookId", suffix: " = ", rank: 1, autocompleteType: "keyword", dataType: ""},
      {value: "WITH METADATA", title: "WITH METADATA", suffix: " = ", rank: 1, autocompleteType: "keyword", dataType: ""},
      {value: "LIMIT", title: "LIMIT", suffix: " ", rank: 1, autocompleteType: "keyword", dataType: ""}];

    //STEP 3 check if IN [ALL FIELDS|NAME FIELDS|EMAIL FIELDS|PHONE FIELDS|SIDEBAR FIELDS
    if (beforeSel.toUpperCase().startsWith("IN")) {
      beforeSel = beforeSel.substring(2);
      beforeSel = beforeSel.trim();
      if (!beforeSel.toUpperCase().startsWith("ALL FIELDS")
      && !beforeSel.toUpperCase().startsWith("NAME FIELDS")
      && !beforeSel.toUpperCase().startsWith("EMAIL FIELDS")
      && !beforeSel.toUpperCase().startsWith("PHONE FIELDS")
      && !beforeSel.toUpperCase().startsWith("SIDEBAR FIELDS")) {
        vm.autocompleteResults = {
          sobjectName: "",
          title: "IN suggestions:",
          results: [{value: "ALL FIELDS", title: "ALL FIELDS", suffix: " ", rank: 1, autocompleteType: "keyword", dataType: ""},
            {value: "NAME FIELDS", title: "NAME FIELDS", suffix: " ", rank: 1, autocompleteType: "keyword", dataType: ""},
            {value: "EMAIL FIELDS", title: "EMAIL FIELDS", suffix: " ", rank: 1, autocompleteType: "keyword", dataType: ""},
            {value: "PHONE FIELDS", title: "PHONE FIELDS", suffix: " ", rank: 1, autocompleteType: "keyword", dataType: ""},
            {value: "SIDEBAR FIELDS", title: "SIDEBAR FIELDS", suffix: " ", rank: 1, autocompleteType: "keyword", dataType: ""}]
        };
        return;
      }
      beforeSel = beforeSel.substring(beforeSel.toUpperCase().indexOf("FIELDS") + 6);
      beforeSel = beforeSel.trim();
    }
    //STEP 4  RETURNING objectType([[field] [ toLabel(fields)] [convertCurrency(Amount)] [FORMAT()], ] ORDER BY fieldOrderByList LIMIT number_of_rows_to_return OFFSET number_of_rows_to_skip)],...
    if (beforeSel.toUpperCase().startsWith("RETURNING")) {
      beforeSel = beforeSel.substring(9);
      beforeSel = beforeSel.trim();
      let matchObjName = beforeSel.match(/^([a-zA-Z0-9_-]+)/i);
      while (matchObjName && matchObjName.length > 1 && matchObjName[1].toUpperCase() != "WITH" && matchObjName[1].toUpperCase() != "LIMIT") { //object name
        let sobjectName = matchObjName[1];
        beforeSel = beforeSel.substring(sobjectName.length);
        beforeSel = beforeSel.trim();
        if (beforeSel.startsWith("(")) { //field
          if (beforeSel.indexOf(")") == -1) {
            let isAfterWhere = false;
            let whereKeywordMatch = /\s+where\s+([a-z0-9_]*)/i.exec(beforeSel);
            if (whereKeywordMatch) {
              isAfterWhere = true;
            }
            this.autocompleteField(vm, ctrlSpace, sobjectName, isAfterWhere);
            return;
          }
          beforeSel = beforeSel.substring(beforeSel.indexOf(")") + 1);
          beforeSel = beforeSel.trim();
        }
        if (beforeSel.startsWith(",")) { // next object
          beforeSel = beforeSel.substring(1);
          beforeSel = beforeSel.trim();
        }
        if (beforeSel == "") {
          this.autocompleteObject(vm, ctrlSpace);
          return;
        }
        matchObjName = beforeSel.match(/^([a-z0-9_-]+)/i);
      }
      if (beforeSel == "") {
        this.autocompleteObject(vm, ctrlSpace);
        return;
      }
    }
    if (beforeSel.toUpperCase().startsWith("WITH")) {
      vm.autocompleteResults = {
        sobjectName: "",
        title: "Suggestions:",
        results: new Enumerable(keywords)
          .filter(keyword => keyword.value.toLowerCase().includes(searchTerm.toLowerCase()))
          .toArray()
      };
      return;
    }
    //default all remaining keywords
    vm.autocompleteResults = {
      sobjectName: "",
      title: "Suggestions:",
      results: new Enumerable(keywords)
        .filter(keyword => keyword.value.toLowerCase().includes(searchTerm.toLowerCase()))
        .toArray()
    };
    return;
  }

  /**
   * GraphQL query autocomplete handling.
   * Only supports the fixed skeleton produced/consumed by callRest():
   * { uiapi { query|aggregate { <Object>(where: ..., orderBy: ..., first: ..., after: ...) {
   *   edges { node { <Field...> | aggregate { <Field> { avg|sum|min|max|count { value|displayValue
   *   } } } } } totalCount } } } }
   * Suggests keywords (uiapi, query, aggregate, edges, node, totalCount, value, label,
   * displayValue), object names after "query {"/"aggregate {", field names after "node {",
   * including one level of to-one relationship nesting (reference fields resolve to their first
   * referenceTo candidate, same simplification used for polymorphic lookups in
   * formula-helper.js), child (one-to-many) relationship sub-queries, aggregate function results,
   * and where/orderBy/first/after arguments (field names, comparison operators, ASC/DESC/nulls).
   * Does not support "and"/"or" combinator arrays in where, argument suggestions for grouping
   * fields alongside an aggregate, or mutations.
   */
  graphqlAutocompleteHandler() {
    let vm = this; // eslint-disable-line consistent-this
    let query = vm.editor.value;
    let selStart = vm.editor.selectionStart;
    let selEnd = vm.editor.selectionEnd;
    let searchTerm = selStart != selEnd
      ? query.substring(selStart, selEnd)
      : query.substring(0, selStart).match(/[a-zA-Z0-9_]*$/)[0];
    selStart = selEnd - searchTerm.length;

    // GraphQL selections are whitespace-separated (no commas), and every suggestion that opens a
    // new nesting level inserts the fully closed "{ }" (or ": { }" for an argument) pair with the
    // caret placed just inside it, since suggestion insertion (applyEdit/setRangeText) does not
    // trigger the editor's key-press driven bracket auto-pairing.
    function nestKeyword(value, colon, rank = 1) {
      let suffix = (colon ? ": " : " ") + "{ }";
      return {value, title: value, suffix, nestOffset: value.length + suffix.length - 1, rank, autocompleteType: "keyword", dataType: ""};
    }
    function plainKeyword(value, rank = 1) {
      return {value, title: value, suffix: " ", rank, autocompleteType: "keyword", dataType: ""};
    }
    function colonKeyword(value, rank = 1) {
      return {value, title: value, suffix: ": ", rank, autocompleteType: "keyword", dataType: ""};
    }
    function filterKeywords(results) {
      return results.filter(r => r.value.toLowerCase().includes(searchTerm.toLowerCase()));
    }

    let stack = this.parseGraphqlContext(query, selStart);
    let frame = stack[stack.length - 1];
    switch (frame.type) {
      case "empty":
        vm.autocompleteResults = {sobjectName: "", title: "Suggestions:", results: filterKeywords([nestKeyword("uiapi")])};
        return;
      case "root":
        vm.autocompleteResults = {sobjectName: "", title: "Suggestions:", results: filterKeywords([nestKeyword("uiapi")])};
        return;
      case "uiapi":
        vm.autocompleteResults = {sobjectName: "", title: "Suggestions:", results: filterKeywords([nestKeyword("query"), nestKeyword("aggregate")])};
        return;
      case "query":
      case "aggregate":
        this.autocompleteGraphqlObject(vm, searchTerm);
        return;
      case "object":
        vm.autocompleteResults = {sobjectName: frame.sobjectName, title: "Suggestions:", results: filterKeywords([nestKeyword("edges"), plainKeyword("totalCount")])};
        return;
      case "edges":
        vm.autocompleteResults = {sobjectName: frame.sobjectName, title: "Suggestions:", results: filterKeywords([nestKeyword("node")])};
        return;
      case "node":
        if (frame.aggregate) {
          vm.autocompleteResults = {sobjectName: frame.sobjectName, title: "Suggestions:", results: filterKeywords([nestKeyword("aggregate")])};
        } else {
          this.autocompleteGraphqlField(vm, searchTerm, frame.sobjectName);
        }
        return;
      case "fieldWrapper": {
        let results = [plainKeyword("value")];
        if (frame.fieldType == "picklist" || frame.fieldType == "multipicklist") {
          results.push(plainKeyword("label", 2), plainKeyword("displayValue", 2));
        }
        vm.autocompleteResults = {sobjectName: "", title: "Suggestions:", results: filterKeywords(results)};
        return;
      }
      case "aggregateFields":
        this.autocompleteGraphqlAggregateField(vm, searchTerm, frame.sobjectName);
        return;
      case "aggregateFunctions":
        vm.autocompleteResults = {
          sobjectName: frame.sobjectName,
          title: "Suggestions:",
          results: filterKeywords([nestKeyword("avg"), nestKeyword("sum"), nestKeyword("min"), nestKeyword("max"), nestKeyword("count")])
        };
        return;
      case "aggregateResult":
        vm.autocompleteResults = {sobjectName: "", title: "Suggestions:", results: filterKeywords([plainKeyword("value"), plainKeyword("displayValue")])};
        return;
      case "argName":
        vm.autocompleteResults = {
          sobjectName: frame.sobjectName,
          title: "Suggestions:",
          results: filterKeywords([nestKeyword("where", true), nestKeyword("orderBy", true), colonKeyword("first"), colonKeyword("after")])
        };
        return;
      case "whereField":
        this.autocompleteGraphqlArgField(vm, searchTerm, frame.sobjectName, "where field suggestions:");
        return;
      case "whereOp":
        vm.autocompleteResults = {
          sobjectName: frame.sobjectName,
          title: frame.fieldName + " operator suggestions:",
          results: filterKeywords([colonKeyword("eq"), colonKeyword("ne"), colonKeyword("gt"), colonKeyword("lt"), colonKeyword("gte"), colonKeyword("lte"), colonKeyword("like"), colonKeyword("in"), colonKeyword("nin")])
        };
        return;
      case "orderByField":
        this.autocompleteGraphqlArgField(vm, searchTerm, frame.sobjectName, "orderBy field suggestions:");
        return;
      case "orderByOptions":
        vm.autocompleteResults = {sobjectName: frame.sobjectName, title: "Suggestions:", results: filterKeywords([colonKeyword("order"), colonKeyword("nulls")])};
        return;
      case "orderByOrderValue":
        vm.autocompleteResults = {sobjectName: "", title: "Suggestions:", results: filterKeywords([plainKeyword("ASC"), plainKeyword("DESC")])};
        return;
      case "orderByNullsValue":
        vm.autocompleteResults = {sobjectName: "", title: "Suggestions:", results: filterKeywords([plainKeyword("FIRST"), plainKeyword("LAST")])};
        return;
      case "firstValue":
        vm.autocompleteResults = {
          sobjectName: "",
          title: "first suggestions:",
          results: filterKeywords([plainKeyword("1"), plainKeyword("10"), plainKeyword("100"), plainKeyword("200")])
        };
        return;
      case "afterValue":
        vm.autocompleteResults = {sobjectName: "", title: "after takes an opaque page cursor (from a previous page's edges[].cursor)", results: []};
        return;
      default:
        vm.autocompleteResults = {sobjectName: "", title: "", results: []};
    }
  }

  autocompleteGraphqlObject(vm, searchTerm) {
    // GraphQL (UI API) always queries the standard API, never the Tooling API.
    let {globalStatus, globalDescribe} = vm.describeInfo.describeGlobal(false);
    if (!globalDescribe) {
      switch (globalStatus) {
        case "loading":
          vm.autocompleteResults = {sobjectName: "", title: "Loading metadata...", results: []};
          return;
        case "loadfailed":
          vm.autocompleteResults = {sobjectName: "", title: "Loading metadata failed.", results: [{value: "Retry", title: "Retry", reload: true}]};
          return;
        default:
          vm.autocompleteResults = {sobjectName: "", title: "Unexpected error: " + globalStatus, results: []};
          return;
      }
    }
    vm.autocompleteResults = {
      sobjectName: "",
      title: "Objects suggestions:",
      results: new Enumerable(globalDescribe.sobjects)
        .filter(sobjectDescribe => sobjectDescribe.queryable && (sobjectDescribe.name.toLowerCase().includes(searchTerm.toLowerCase()) || sobjectDescribe.label.toLowerCase().includes(searchTerm.toLowerCase())))
        .map(sobjectDescribe => ({value: sobjectDescribe.name, title: sobjectDescribe.label, suffix: " { }", nestOffset: sobjectDescribe.name.length + 3, rank: 1, autocompleteType: "object", dataType: ""}))
        .toArray()
        .sort(this.resultsSort(searchTerm))
    };
  }

  // Resolves sobjectName's describe for GraphQL suggestions, writing an appropriate
  // loading/loadfailed/notfound message into vm.autocompleteResults and returning null while it
  // isn't ready yet, or the sobjectDescribe once it is. Shared by every GraphQL suggestion builder
  // that needs a describe (field, argument-field, and aggregate-field suggestions).
  resolveGraphqlSobject(vm, sobjectName) {
    let {sobjectStatus, sobjectDescribe} = vm.describeInfo.describeSobject(false, sobjectName);
    if (sobjectDescribe) {
      return sobjectDescribe;
    }
    switch (sobjectStatus) {
      case "loading":
        vm.autocompleteResults = {sobjectName, title: "Loading " + sobjectName + " metadata...", results: []};
        break;
      case "loadfailed":
        vm.autocompleteResults = {sobjectName, title: "Loading " + sobjectName + " metadata failed.", results: [{value: "Retry", title: "Retry", reload: true}]};
        break;
      case "notfound":
        vm.autocompleteResults = {sobjectName, title: "Unknown object: " + sobjectName, results: []};
        break;
      default:
        vm.autocompleteResults = {sobjectName, title: "Unexpected error for object: " + sobjectName + ": " + sobjectStatus, results: []};
    }
    return null;
  }

  autocompleteGraphqlField(vm, searchTerm, sobjectName) {
    let sobjectDescribe = this.resolveGraphqlSobject(vm, sobjectName);
    if (!sobjectDescribe) {
      return;
    }
    vm.autocompleteResults = {
      sobjectName,
      title: sobjectName + " fields suggestions:",
      results: new Enumerable(sobjectDescribe.fields)
        .filter(field => field.type != "address" && field.type != "location")
        .filter(field => field.type != "reference" || field.relationshipName)
        .filter(field => field.name.toLowerCase().includes(searchTerm.toLowerCase())
          || field.label.toLowerCase().includes(searchTerm.toLowerCase())
          || (field.relationshipName && field.relationshipName.toLowerCase().includes(searchTerm.toLowerCase())))
        .map(field => {
          if (field.type == "id") {
            return {value: field.name, title: field.label, suffix: " ", rank: 1, autocompleteType: "fieldName", dataType: field.type};
          } else if (field.type == "reference") {
            // UI API GraphQL exposes to-one relationships under their relationship name (e.g.
            // "Account"), not the raw foreign-key field name (e.g. "AccountId").
            return {value: field.relationshipName, title: field.label, suffix: " { }", nestOffset: field.relationshipName.length + 3, rank: 1, autocompleteType: "relationshipName", dataType: field.type};
          } else {
            return {value: field.name, title: field.label, suffix: " { value } ", rank: 1, autocompleteType: "fieldName", dataType: field.type};
          }
        })
        .concat(
          new Enumerable(sobjectDescribe.childRelationships)
            .filter(rel => rel.relationshipName && (rel.relationshipName.toLowerCase().includes(searchTerm.toLowerCase()) || rel.childSObject.toLowerCase().includes(searchTerm.toLowerCase())))
            .map(rel => ({value: rel.relationshipName, title: rel.relationshipName + "(" + rel.childSObject + "." + rel.field + ")", suffix: " { }", nestOffset: rel.relationshipName.length + 3, rank: 2, autocompleteType: "object", dataType: rel.childSObject}))
        )
        .toArray()
        .sort(this.resultsSort(searchTerm))
    };
  }

  // Field suggestions for a "where: { <here> }" or "orderBy: { <here> }" argument body -- each
  // field opens a "FieldName: { ... }" filter/sort-option object, keyed by the plain API field
  // name (where/orderBy target the underlying field directly, not the relationship name the way
  // node selections do).
  autocompleteGraphqlArgField(vm, searchTerm, sobjectName, title) {
    let sobjectDescribe = this.resolveGraphqlSobject(vm, sobjectName);
    if (!sobjectDescribe) {
      return;
    }
    vm.autocompleteResults = {
      sobjectName,
      title,
      results: new Enumerable(sobjectDescribe.fields)
        .filter(field => field.type != "address" && field.type != "location")
        .filter(field => field.name.toLowerCase().includes(searchTerm.toLowerCase()) || field.label.toLowerCase().includes(searchTerm.toLowerCase()))
        .map(field => ({value: field.name, title: field.label, suffix: ": { }", nestOffset: field.name.length + 4, rank: 1, autocompleteType: "fieldName", dataType: field.type}))
        .toArray()
        .sort(this.resultsSort(searchTerm))
    };
  }

  // Field suggestions for a node's "aggregate: { <here> }" body -- each field opens an
  // "FieldName { avg { ... } ... }" aggregate-functions object. Reference/address fields are
  // excluded since aggregate functions (avg/sum/min/max/count) don't apply to them.
  autocompleteGraphqlAggregateField(vm, searchTerm, sobjectName) {
    let sobjectDescribe = this.resolveGraphqlSobject(vm, sobjectName);
    if (!sobjectDescribe) {
      return;
    }
    vm.autocompleteResults = {
      sobjectName,
      title: sobjectName + " aggregate fields suggestions:",
      results: new Enumerable(sobjectDescribe.fields)
        .filter(field => field.type != "address" && field.type != "reference" && field.type != "location")
        .filter(field => field.name.toLowerCase().includes(searchTerm.toLowerCase()) || field.label.toLowerCase().includes(searchTerm.toLowerCase()))
        .map(field => ({value: field.name, title: field.label, suffix: " { }", nestOffset: field.name.length + 3, rank: 1, autocompleteType: "fieldName", dataType: field.type}))
        .toArray()
        .sort(this.resultsSort(searchTerm))
    };
  }

  // Resolves an identifier at a GraphQL field-selection position to its describe field, matching
  // either the API field name (e.g. "Id") or, for reference fields, the relationship name UI API
  // GraphQL actually exposes them under (e.g. "Account", not "AccountId").
  findGraphqlField(sobjectDescribe, ident) {
    if (!sobjectDescribe) {
      return null;
    }
    let lower = ident.toLowerCase();
    return sobjectDescribe.fields.find(f => f.name.toLowerCase() == lower)
      || sobjectDescribe.fields.find(f => f.relationshipName && f.relationshipName.toLowerCase() == lower)
      || null;
  }

  // Resolves an identifier at a GraphQL field-selection position to a child (one-to-many)
  // relationship, so a nested sub-query (e.g. Contacts on Account) is recognized and repeats the
  // same edges/node shape as the top-level query object.
  findGraphqlChildRelationship(sobjectDescribe, ident) {
    if (!sobjectDescribe) {
      return null;
    }
    let lower = ident.toLowerCase();
    return sobjectDescribe.childRelationships.find(rel => rel.relationshipName && rel.relationshipName.toLowerCase() == lower) || null;
  }

  // Skips a balanced, string-aware "(...)" argument list starting at text[pos] (a "(" character),
  // returning the index right after the matching ")", or -1 if it's still unclosed within `text`
  // (the caret sits inside it -- parseGraphqlContext then parses the arguments themselves instead
  // of skipping over them).
  skipGraphqlArgs(text, pos) {
    let i = pos + 1;
    let depth = 1;
    while (i < text.length && depth > 0) {
      let ch = text[i];
      if (ch == "\"") {
        i++;
        while (i < text.length && text[i] != "\"") {
          if (text[i] == "\\") i++;
          i++;
        }
      } else if (ch == "(") {
        depth++;
      } else if (ch == ")") {
        depth--;
      }
      i++;
    }
    return depth > 0 ? -1 : i;
  }

  // Parses the contents of a GraphQL object's still-open argument list, e.g.
  // Account(where: { Industry: { eq: "x" } }) -- reached only when the caret sits inside an
  // unclosed "(...)" (parseGraphqlContext delegates here instead of skipping over it, since it
  // can no longer just jump to a matching ")" that hasn't been typed yet). Arguments have their
  // own small grammar (argName: value, with where/orderBy taking a nested field-keyed filter/sort
  // object) so they're parsed independently of the outer object/edges/node frame stack, using the
  // same left-to-right, best-effort scanning style. "and"/"or" combinator arrays (e.g.
  // where: { and: [...] }) are not supported: a "[" is treated as an opaque, unclassified nesting
  // level, so a caret inside one gets a best-effort (possibly inaccurate) context rather than a
  // crash.
  parseGraphqlArgsContext(argsText, sobjectName) {
    let stack = [{type: "argName", sobjectName}];
    let pendingIdent = null;
    let i = 0;
    while (i < argsText.length) {
      let ch = argsText[i];
      let top = stack[stack.length - 1];
      if (/\s/.test(ch) || ch == "," || ch == ":") {
        i++;
      } else if (ch == "\"") {
        i++;
        while (i < argsText.length && argsText[i] != "\"") {
          if (argsText[i] == "\\") i++;
          i++;
        }
        i++;
        pendingIdent = null;
      } else if (ch == "{" || ch == "[") {
        let frame;
        if (ch == "[") {
          frame = {type: "unknown"};
        } else if (top.type == "argName" && pendingIdent && pendingIdent.toLowerCase() == "where") {
          frame = {type: "whereField", sobjectName: top.sobjectName};
        } else if (top.type == "whereField" && pendingIdent) {
          frame = {type: "whereOp", sobjectName: top.sobjectName, fieldName: pendingIdent};
        } else if (top.type == "argName" && pendingIdent && pendingIdent.toLowerCase() == "orderby") {
          frame = {type: "orderByField", sobjectName: top.sobjectName};
        } else if (top.type == "orderByField" && pendingIdent) {
          frame = {type: "orderByOptions", sobjectName: top.sobjectName, fieldName: pendingIdent};
        } else {
          frame = {type: "unknown"};
        }
        stack.push(frame);
        pendingIdent = null;
        i++;
      } else if (ch == "}" || ch == "]") {
        if (stack.length > 1) {
          stack.pop();
        }
        pendingIdent = null;
        i++;
      } else if (/[a-zA-Z_]/.test(ch)) {
        let start = i;
        while (i < argsText.length && /[a-zA-Z0-9_]/.test(argsText[i])) i++;
        pendingIdent = argsText.substring(start, i);
      } else {
        i++;
      }
    }
    let top = stack[stack.length - 1];
    let lower = pendingIdent ? pendingIdent.toLowerCase() : "";
    if (top.type == "argName" && lower == "first") {
      return {type: "firstValue"};
    }
    if (top.type == "argName" && lower == "after") {
      return {type: "afterValue"};
    }
    if (top.type == "orderByOptions" && lower == "order") {
      return {type: "orderByOrderValue"};
    }
    if (top.type == "orderByOptions" && lower == "nulls") {
      return {type: "orderByNullsValue"};
    }
    return top;
  }

  // Builds the GraphQL selection-nesting frame stack for the text before the caret, by walking the
  // fixed skeleton { uiapi { query|aggregate { <Object>(where: ..., orderBy: ..., first: ...,
  // after: ...) { edges { node { <Field...> | aggregate { <Field> { <avgSumMinMaxCount> { ... } }
  // } } } totalCount } } } } left to right. Best-effort/tolerant like the rest of this file's
  // hand-rolled parsers: an unrecognized token just produces an "unknown" frame instead of
  // throwing, and a stray "}" is ignored rather than underflowing the stack (both routinely happen
  // while the user is still mid-edit).
  parseGraphqlContext(query, contextEnd) {
    let text = query.substring(0, contextEnd);
    let stack = [];
    let pendingIdent = null;
    let i = 0;
    while (i < text.length) {
      let ch = text[i];
      if (/\s/.test(ch)) {
        i++;
      } else if (ch == "\"") {
        i++;
        while (i < text.length && text[i] != "\"") {
          if (text[i] == "\\") i++;
          i++;
        }
        i++;
        pendingIdent = null;
      } else if (ch == "(") {
        // The object identifier immediately precedes its own argument list, e.g. "Account(...)".
        let objectName = pendingIdent;
        let closeIdx = this.skipGraphqlArgs(text, i);
        if (closeIdx == -1) {
          // The caret sits inside these still-open arguments: parse them directly instead of
          // skipping over them (there is no closing ")" within `text` to jump to), and stop --
          // argument context is independent of the outer object/edges/node frame stack.
          return [this.parseGraphqlArgsContext(text.substring(i + 1), objectName)];
        }
        i = closeIdx;
      } else if (ch == "{") {
        let parent = stack.length ? stack[stack.length - 1] : null;
        let frame;
        if (!parent) {
          frame = {type: "root"};
        } else if (parent.type == "root" && pendingIdent == "uiapi") {
          frame = {type: "uiapi"};
        } else if (parent.type == "uiapi" && pendingIdent == "query") {
          frame = {type: "query"};
        } else if (parent.type == "uiapi" && pendingIdent == "aggregate") {
          frame = {type: "aggregate"};
        } else if ((parent.type == "query" || parent.type == "aggregate") && pendingIdent) {
          frame = {type: "object", sobjectName: pendingIdent, aggregate: parent.type == "aggregate"};
        } else if (parent.type == "object" && pendingIdent == "edges") {
          frame = {type: "edges", sobjectName: parent.sobjectName, aggregate: parent.aggregate};
        } else if (parent.type == "edges" && pendingIdent == "node") {
          frame = {type: "node", sobjectName: parent.sobjectName, aggregate: parent.aggregate};
        } else if (parent.type == "node" && parent.aggregate) {
          // Aggregate-mode nodes only expose the "aggregate { <Field> { <fn> { ... } } }"
          // container -- grouping fields alongside it are not supported.
          frame = pendingIdent && pendingIdent.toLowerCase() == "aggregate"
            ? {type: "aggregateFields", sobjectName: parent.sobjectName}
            : {type: "unknown"};
        } else if (parent.type == "aggregateFields" && pendingIdent) {
          frame = {type: "aggregateFunctions", sobjectName: parent.sobjectName, fieldName: pendingIdent};
        } else if (parent.type == "aggregateFunctions" && pendingIdent) {
          frame = {type: "aggregateResult"};
        } else if (parent.type == "node" && pendingIdent) {
          let {sobjectDescribe} = this.describeInfo.describeSobject(false, parent.sobjectName);
          let field = this.findGraphqlField(sobjectDescribe, pendingIdent);
          let childRel = field ? null : this.findGraphqlChildRelationship(sobjectDescribe, pendingIdent);
          if (field && field.type == "reference" && field.referenceTo && field.referenceTo.length > 0) {
            // Polymorphic reference fields (e.g. Owner) resolve to the first referenceTo candidate only.
            frame = {type: "node", sobjectName: field.referenceTo[0]};
          } else if (childRel) {
            // Child (one-to-many) relationships (e.g. Contacts on Account) repeat the same
            // "edges { node { ... } }" shape as the top-level query object.
            frame = {type: "object", sobjectName: childRel.childSObject};
          } else {
            frame = {type: "fieldWrapper", fieldType: field ? field.type : ""};
          }
        } else {
          frame = {type: "unknown"};
        }
        stack.push(frame);
        pendingIdent = null;
        i++;
      } else if (ch == "}") {
        if (stack.length > 0) {
          stack.pop();
        }
        pendingIdent = null;
        i++;
      } else if (/[a-zA-Z_]/.test(ch)) {
        let start = i;
        while (i < text.length && /[a-zA-Z0-9_]/.test(text[i])) i++;
        pendingIdent = text.substring(start, i);
      } else {
        i++;
      }
    }
    if (stack.length == 0) {
      stack.push({type: "empty"});
    }
    return stack;
  }

  resultsSort(searchTerm) {
    function sortRank({value, title}) {
      let i = 0;
      if (value.toLowerCase() == searchTerm.toLowerCase()) {
        return i;
      }
      i++;
      if (title.toLowerCase() == searchTerm.toLowerCase()) {
        return i;
      }
      i++;
      if (value.toLowerCase().startsWith(searchTerm.toLowerCase())) {
        return i;
      }
      i++;
      if (title.toLowerCase().startsWith(searchTerm.toLowerCase())) {
        return i;
      }
      i++;
      if (value.toLowerCase().includes("__" + searchTerm.toLowerCase())) {
        return i;
      }
      i++;
      if (value.toLowerCase().includes("_" + searchTerm.toLowerCase())) {
        return i;
      }
      i++;
      if (title.toLowerCase().includes(" " + searchTerm.toLowerCase())) {
        return i;
      }
      i++;
      return i;
    }
    return function(a, b) {
      return sortRank(a) - sortRank(b) || a.rank - b.rank || a.value.localeCompare(b.value);
    };
  }
  autocompleteObject(vm, ctrlSpace) {
    let {globalStatus, globalDescribe} = vm.describeInfo.describeGlobal(vm.queryTooling);
    let query = vm.editor.value;
    let selStart = vm.editor.selectionStart;
    let selEnd = vm.editor.selectionEnd;
    let searchTerm = selStart != selEnd
      ? query.substring(selStart, selEnd)
      : query.substring(0, selStart).match(/[a-zA-Z0-9_]*$/)[0];
    selStart = selEnd - searchTerm.length;

    if (!globalDescribe) {
      switch (globalStatus) {
        case "loading":
          vm.autocompleteResults = {
            sobjectName: "",
            title: "Loading metadata...",
            results: []
          };
          return;
        case "loadfailed":
          vm.autocompleteResults = {
            sobjectName: "",
            title: "Loading metadata failed.",
            results: [{value: "Retry", title: "Retry", reload: true}]
          };
          return;
        default:
          vm.autocompleteResults = {
            sobjectName: "",
            title: "Unexpected error: " + globalStatus,
            results: []
          };
          return;
      }
    }
    if (ctrlSpace) {
      let ar = new Enumerable(globalDescribe.sobjects)
        .filter(sobjectDescribe => sobjectDescribe.queryable && (sobjectDescribe.name.toLowerCase().includes(searchTerm.toLowerCase()) || sobjectDescribe.label.toLowerCase().includes(searchTerm.toLowerCase())))
        .map(sobjectDescribe => sobjectDescribe.name)
        .toArray();
      if (ar.length > 0) {
        vm.editor.focus();
        vm.applyEdit(ar.join(", "), selStart, selEnd, "end");
      }
      vm.editorAutocompleteHandler();
      return;
    }
    vm.autocompleteResults = {
      sobjectName: "",
      title: "Objects suggestions:",
      results: new Enumerable(globalDescribe.sobjects)
        .filter(sobjectDescribe => sobjectDescribe.queryable && (sobjectDescribe.name.toLowerCase().includes(searchTerm.toLowerCase()) || sobjectDescribe.label.toLowerCase().includes(searchTerm.toLowerCase())))
        .map(sobjectDescribe => ({value: sobjectDescribe.name, title: sobjectDescribe.label, suffix: " ", rank: 1, autocompleteType: "object", dataType: ""}))
        .toArray()
        .sort(this.resultsSort(searchTerm))
    };
  }

  suggestFieldValues(){
    //previous object suggestion
    let sobjectName = this.autocompleteResults.sobjectName;
    let useToolingApi = this.queryTooling;
    let selStart = this.editor.selectionStart;
    let selEnd = this.editor.selectionEnd;
    let query = this.editor.value;
    let searchTerm = selStart != selEnd
      ? query.substring(selStart, selEnd)
      : query.substring(0, selStart).match(/[a-zA-Z0-9_]*$/)[0];
    selStart = selEnd - searchTerm.length;
    let contextValueFields = this.autocompleteResults.contextValueFields;
    let fieldNames = contextValueFields.map(contextValueField => contextValueField.sobjectDescribe.name + "." + contextValueField.field.name).join(", ");
    if (contextValueFields.length > 1) {
      this.autocompleteResults = {
        sobjectName,
        title: "Multiple possible fields: " + fieldNames,
        results: []
      };
      return;
    }
    let contextValueField = contextValueFields[0];
    let queryMethod = useToolingApi ? "tooling/query" : this.queryAll ? "queryAll" : "query";
    let acQuery = "select " + contextValueField.field.name + " from " + contextValueField.sobjectDescribe.name;
    let filters = [];
    if (contextValueField.sobjectDescribe.name === "RecordType" && contextValueField.objectName) {
      filters.push("SobjectType = '" + contextValueField.objectName + "'");
    }
    if (searchTerm) {
      filters.push(contextValueField.field.name + " like '%" + searchTerm.replace(/([%_\\'])/g, "\\$1") + "%'");
    }
    if (filters.length > 0) {
      acQuery += " where " + filters.join(" and ");
    }
    acQuery += " group by " + contextValueField.field.name + " limit 100";
    this.spinFor(sfConn.rest("/services/data/v" + apiVersion + "/" + queryMethod + "/?q=" + encodeURIComponent(acQuery), {progressHandler: this.autocompleteProgress})
      .catch(err => {
        if (err.name != "AbortError") {
          this.autocompleteResults = {
            sobjectName,
            title: "Error: " + err.message,
            results: []
          };
        }
        return null;
      })
      .then(data => {
        this.autocompleteProgress = {};
        if (!data) {
          return;
        }
        this.autocompleteResults = {
          sobjectName,
          title: fieldNames + " values suggestions:",
          results: new Enumerable(data.records)
            .map(record => record[contextValueField.field.name])
            .filter(value => value)
            .map(value => ({value: soqlString(value), title: value, suffix: " ", rank: 1, autocompleteType: "fieldValue"}))
            .toArray()
            .sort(this.resultsSort(searchTerm))
        };
      }));
    this.autocompleteResults = {
      sobjectName,
      title: "Loading " + fieldNames + " values...",
      results: []
    };
  }
  isInClause(query, start, selStart) {
    const text = query.substring(start, selStart);
    const inMatch = text.match(/\s*(includes|excludes|in)\s*\(\s*/i);
    if (!inMatch) return null;

    // Start after the opening parenthesis
    let pos = inMatch.index + inMatch[0].length;
    if (inMatch[1].toLowerCase() == "in" && text.substring(pos).match(/^select\b/i)) {
      return null;
    }
    let parenDepth = 1;
    let inString = false;

    while (pos < text.length && parenDepth > 0) {
      const char = text[pos];

      // Skip whitespace only when NOT inside a string (whitespace between values is allowed)
      if (!inString && (char === " " || char === "\t" || char === "\n" || char === "\r" || char === ",")) {
        pos++;
        continue;
      }

      // Handle SOQL escape character: \ (backslash)
      if (char === "\\" && inString) {
        // Escaped character - skip the backslash and the next character
        // This handles \' (escaped quote) and \\ (escaped backslash)
        pos += 2;
        continue;
      }

      // Handle quotes
      if (char === "'") {
        // Toggle string state
        inString = !inString;
      } else if (!inString) {
        // Only count parentheses when we're NOT inside a string
        if (char === "(") {
          parenDepth++;
        } else if (char === ")") {
          parenDepth--;
          // If we closed the IN clause parenthesis, we're no longer in the IN clause
          if (parenDepth === 0) {
            if (pos < text.length) {
              return this.isInClause(query, start + pos, selStart);
            } else {
              return null;
            }
          }
        }
      }
      pos++;
    }

    // If we reach here, we're still inside the IN clause (parenDepth > 0)
    // or we're at the end of the text while still inside
    return {0: query.substring(start + inMatch.index, start + pos), 1: inMatch[1]};
  }
  autocompleteField(vm, ctrlSpace, sobjectName, isAfterWhere) {
    let useToolingApi = vm.queryTooling;
    let selStart = vm.editor.selectionStart;
    let selEnd = vm.editor.selectionEnd;
    let query = vm.editor.value;
    let searchTerm = selStart != selEnd
      ? query.substring(selStart, selEnd)
      : query.substring(0, selStart).match(/[a-zA-Z0-9_]*$/)[0];
    selStart = selEnd - searchTerm.length;

    /*
        * The context of a field is used to support queries on relationship fields.
        *
        * For example: If the cursor is at the end of the query "select Id from Contact where Account.Owner.Usern"
        * then the the searchTerm we want to autocomplete is "Usern", the contextPath is "Account.Owner." and the sobjectName is "Contact"
        *
        * When autocompleting field values in the query "select Id from Contact where Account.Type = 'Cus"
        * then the searchTerm we want to autocomplete is "Cus", the fieldName is "Type", the contextPath is "Account." and the sobjectName is "Contact"
        */

    let contextEnd = selStart;
    //after limit no proposition of field or field value
    if (query.substring(0, selStart).match(/(\s+limit)\s+[0-9]*\s*$/i)) {
      vm.autocompleteResults = {
        sobjectName,
        title: "LIMIT suggestions:",
        results: [{value: "1", title: "1", suffix: " ", rank: 1, autocompleteType: "variable", dataType: ""},
          {value: "10", title: "10", suffix: " ", rank: 1, autocompleteType: "variable", dataType: ""},
          {value: "100", title: "100", suffix: " ", rank: 1, autocompleteType: "variable", dataType: ""}
        ]
      };
      return; // don't autocomplete after LIMIT
    }
    // If we are on the right hand side of a comparison operator, autocomplete field values
    //opérator are = < > <= >= != includes() excludes() in like
    // Optimized regex: prevent catastrophic backtracking
    //let isFieldValue = query.substring(0, selStart).match(/\s*(<|>|<=|>=|=|!=|like)\s*('[^']*|\S*)$/i) || query.substring(0, selStart).match(/\s*(includes|excludes|in)\s*\(\s*(?:(?:'[^']*'\s*,\s*)+|')('?[^'\s]*)$/i);
    let isFieldValue = query.substring(0, selStart).match(/\s*(<|>|<=|>=|=|!=|like)\s*('[^']*|\S*)$/i) || this.isInClause(query, 0, selStart);
    let fieldName = null;
    if (isFieldValue) {
      let fieldEnd = selStart - isFieldValue[0].length;
      let fieldNameMatch = query.substring(0, fieldEnd).match(/[a-zA-Z0-9_]+$/);
      if (fieldNameMatch) {
        fieldName = fieldNameMatch[0];
        contextEnd = fieldEnd - fieldName.length;
      }
    }
    let isTypeOfWhen = !isAfterWhere && query.substring(0, selStart).match(/\s+TYPEOF\s+([a-z0-9_]*)\s+(?:WHEN\s+[a-z0-9_-]*\s+THEN\s+[a-z0-9_.]*\s+)*WHEN\s+\S*$/i);
    let isTypeOfThen = !isAfterWhere && query.substring(0, selStart).match(/\s+TYPEOF\s+(?:[a-z0-9_]*)\s+(?:WHEN\s+[a-z0-9_-]*\s+THEN\s+[a-z0-9_.]*\s+)*WHEN\s+(\S*)\s+THEN\s+\S*$/i);
    let isTypeOfEnd = !isAfterWhere && query.substring(0, selStart).match(/\s+TYPEOF\s+(?:[a-z0-9_]*)\s+(?:WHEN\s+[a-z0-9_-]*\s+THEN\s+[a-z0-9_.]*\s+)*WHEN\s+(\S*)\s+THEN\s+\S*\s+$/i);
    let isAfterOrderBy = query.substring(0, selStart).match(/[\n\s()]+ORDER\s+BY\s*/i);
    let isAfterGroupBy = query.substring(0, selStart).match(/[\n\s()]+GROUP\s+BY\s*/i);

    /*
    contextSobjectDescribes is a set of describe results for the relevant context sobjects.
    Example: "select Subject, Who.Name from Task"
    The context sobjects for "Subject" is {"Task"}.
    The context sobjects for "Who" is {"Task"}.
    The context sobjects for "Name" is {"Contact", "Lead"}.
    */
    let contextPath = query.substring(0, contextEnd).match(/[a-zA-Z0-9_.]*$/)[0];
    if (isTypeOfThen) {
      sobjectName = isTypeOfThen[1];
    }
    let {sobjectStatus, sobjectDescribe} = vm.describeInfo.describeSobject(useToolingApi, sobjectName);
    if (!sobjectDescribe) {
      switch (sobjectStatus) {
        case "loading":
          vm.autocompleteResults = {
            sobjectName,
            title: "Loading " + sobjectName + " metadata...",
            results: []
          };
          return;
        case "loadfailed":
          vm.autocompleteResults = {
            sobjectName,
            title: "Loading " + sobjectName + " metadata failed.",
            results: [{value: "Retry", title: "Retry", reload: true}]
          };
          return;
        case "notfound":
          vm.autocompleteResults = {
            sobjectName,
            title: "Unknown object: " + sobjectName,
            results: []
          };
          return;
        default:
          vm.autocompleteResults = {
            sobjectName,
            title: "Unexpected error for object: " + sobjectName + ": " + sobjectStatus,
            results: []
          };
          return;
      }
    }
    let contextSobjectDescribes = new Enumerable([sobjectDescribe]);
    // The sobject(s) that own the last relationship hop in contextPath, e.g. for "Account.RecordType."
    // this is {Account}, not {RecordType}. Used to scope RecordType.Name value suggestions to the right object.
    let parentSobjectDescribes = contextSobjectDescribes;
    let sobjectStatuses = new Map(); // Keys are error statuses, values are an object name with that status. Only one object name in the value, since we only show one error message.
    let lastIsPolymorph = false;
    if (contextPath) {
      let contextFields = contextPath.split(".");
      contextFields.pop(); // always empty
      for (let referenceFieldName of contextFields) {
        parentSobjectDescribes = contextSobjectDescribes;
        let newContextSobjectDescribes = new Set();
        let refTos = contextSobjectDescribes
          .flatMap(contextSobjectDescribe => contextSobjectDescribe.fields)
          .filter(field => field.relationshipName && field.relationshipName.toLowerCase() == referenceFieldName.toLowerCase())
          .flatMap(field => field.referenceTo).toArray();
        if (refTos.length > 10) {
          vm.autocompleteResults = {
            sobjectName,
            contextPath,
            title: "Field suggestions:",
            results: [{value: "Id", title: "Id", suffix: (isAfterWhere || isAfterGroupBy || isAfterOrderBy) ? " " : ", ", rank: 2, autocompleteType: "fieldName", dataType: "id"},
              {value: "Type", title: "Type", suffix: (isAfterWhere || isAfterGroupBy || isAfterOrderBy) ? " " : ", ", rank: 2, autocompleteType: "fieldName", dataType: "string"},
              {value: "Name", title: "Name", suffix: (isAfterWhere || isAfterGroupBy || isAfterOrderBy) ? " " : ", ", rank: 2, autocompleteType: "fieldName", dataType: "string"},
              {value: "CreatedBy.", title: "CreatedBy", suffix: "", rank: 2, autocompleteType: "relationshipName", dataType: ""},
              {value: "LastModifiedBy.", title: "LastModifiedBy", suffix: "", rank: 2, autocompleteType: "relationshipName", dataType: ""},
              {value: "LastModifiedById", title: "LastModifiedById", suffix: (isAfterWhere || isAfterGroupBy || isAfterOrderBy) ? " " : ", ", rank: 2, autocompleteType: "fieldName", dataType: "reference"},
              {value: "CreatedById", title: "CreatedById", suffix: (isAfterWhere || isAfterGroupBy || isAfterOrderBy) ? " " : ", ", rank: 2, autocompleteType: "fieldName", dataType: "reference"},
              {value: "CreatedDate", title: "CreatedDate", suffix: (isAfterWhere || isAfterGroupBy || isAfterOrderBy) ? " " : ", ", rank: 2, autocompleteType: "fieldName", dataType: "datetime"},
              {value: "LastModifiedDate", title: "LastModifiedDate", suffix: (isAfterWhere || isAfterGroupBy || isAfterOrderBy) ? " " : ", ", rank: 2, autocompleteType: "fieldName", dataType: "datetime"}
            ]
          };
          return;
        }
        lastIsPolymorph = (refTos.length > 1);
        for (let referencedSobjectName of refTos) {
          let {sobjectStatus, sobjectDescribe} = vm.describeInfo.describeSobject(useToolingApi, referencedSobjectName);
          if (sobjectDescribe) {
            newContextSobjectDescribes.add(sobjectDescribe);
          } else {
            sobjectStatuses.set(sobjectStatus, referencedSobjectName);
          }
        }
        contextSobjectDescribes = new Enumerable(newContextSobjectDescribes);
      }
    }

    if (!contextSobjectDescribes.some()) {
      if (sobjectStatuses.has("loading")) {
        vm.autocompleteResults = {
          sobjectName,
          title: "Loading " + sobjectStatuses.get("loading") + " metadata...",
          results: []
        };
        return;
      }
      if (sobjectStatuses.has("loadfailed")) {
        vm.autocompleteResults = {
          sobjectName,
          title: "Loading " + sobjectStatuses.get("loadfailed") + " metadata failed.",
          results: [{value: "Retry", title: "Retry", reload: true}]
        };
        return;
      }
      if (sobjectStatuses.has("notfound")) {
        vm.autocompleteResults = {
          sobjectName,
          title: "Unknown object: " + sobjectStatuses.get("notfound"),
          results: []
        };
        return;
      }
      if (sobjectStatuses.size > 0) {
        vm.autocompleteResults = {
          sobjectName,
          title: "Unexpected error: " + sobjectStatus,
          results: []
        };
        return;
      }
      vm.autocompleteResults = {
        sobjectName,
        title: "Unknown field: " + sobjectName + "." + contextPath,
        results: []
      };
      return;
    }
    let isAfterHaving = query.substring(0, selStart).match(/[\n\s()]+(HAVING)[\n\s()]+[a-zA-Z0-9._()-]+[\n\s()]+\S*$/i);
    let isOperator = isAfterWhere && (isAfterHaving || (!isAfterOrderBy && !isAfterGroupBy && query.substring(0, selStart).match(/[\n\s()]+(AND|WHERE|OR)[\n\s()]+[a-zA-Z0-9._()-]+[\n\s()]+\S*$/i)));
    let isBooleanOperator = isAfterWhere && !isAfterOrderBy && !isAfterGroupBy && !isFieldValue && !isOperator && query.substring(0, selStart).match(/(\s*[<>=!]+|(?:\s+not)?\s+(includes|excludes|in)\s*\(|\s+like)\s*\(?(?:[^,]*,)*('?[^'\s]*'?)\s+$/i);

    if (isFieldValue) {
      if (!fieldName) {
        //the operator follows an expression (e.g. COUNT(Id) > ), not a field: no value to suggest
        vm.autocompleteResults = {
          sobjectName,
          title: "Value:",
          results: []
        };
        return;
      }
      //check if fieldname is polymorphique field
      if (fieldName.toLowerCase() == "type"
        && contextPath != null
        && (contextPath.toLowerCase().endsWith("who.")
        || contextPath.toLowerCase().endsWith("what.")
        || contextPath.toLowerCase().endsWith("owner.")
        || contextPath.toLowerCase().endsWith("linkedentity."))) {
        this.autocompleteObject(vm, ctrlSpace);
        return;
      }
      // Autocomplete field values
      let parentObjectName = parentSobjectDescribes.toArray()[0]?.name ?? sobjectName;
      let contextValueFields = contextSobjectDescribes
        .flatMap(sobjectDescribe => sobjectDescribe.fields
          .filter(field => field.name.toLowerCase() == fieldName.toLowerCase())
          .map(field => ({sobjectDescribe, field, objectName: parentObjectName}))
        )
        .toArray();
      if (contextValueFields.length == 0) {
        vm.autocompleteResults = {
          sobjectName,
          title: "Unknown field: " + sobjectDescribe.name + "." + contextPath + fieldName,
          results: []
        };
        return;
      }
      let fieldNames = contextValueFields.map(contextValueField => contextValueField.sobjectDescribe.name + "." + contextValueField.field.name).join(", ");
      if (ctrlSpace) {
        // Since this performs a Salesforce API call, we ask the user to opt in by pressing Ctrl+Space
        vm.suggestFieldValues();
        return;
      }
      let ar = new Enumerable(contextValueFields).flatMap(function* ({field}) {
        yield* field.picklistValues.map(pickVal => ({value: soqlString(pickVal.value), title: pickVal.label ?? pickVal.value, suffix: " ", rank: 1, autocompleteType: "picklistValue", dataType: ""}));
        if (field.type == "boolean") {
          yield {value: "true", title: "true", suffix: " ", rank: 1};
          yield {value: "false", title: "false", suffix: " ", rank: 1};
        }
        if (field.type == "date" || field.type == "datetime") {
          let pad = (n, d) => ("000" + n).slice(-d);
          let d = new Date();
          if (field.type == "date") {
            yield {value: pad(d.getFullYear(), 4) + "-" + pad(d.getMonth() + 1, 2) + "-" + pad(d.getDate(), 2), title: "Today", suffix: " ", rank: 1};
          }
          if (field.type == "datetime") {
            yield {
              value: pad(d.getFullYear(), 4) + "-" + pad(d.getMonth() + 1, 2) + "-" + pad(d.getDate(), 2) + "T"
                + pad(d.getHours(), 2) + ":" + pad(d.getMinutes(), 2) + ":" + pad(d.getSeconds(), 2) + "." + pad(d.getMilliseconds(), 3)
                + (d.getTimezoneOffset() <= 0 ? "+" : "-") + pad(Math.floor(Math.abs(d.getTimezoneOffset()) / 60), 2)
                + ":" + pad(Math.abs(d.getTimezoneOffset()) % 60, 2),
              title: "Now",
              suffix: " ",
              rank: 1
            };
          }
          // from https://developer.salesforce.com/docs/atlas.en-us.soql_sosl.meta/soql_sosl/sforce_api_calls_soql_select_dateformats.htm Winter 24
          yield {value: "YESTERDAY", title: "Starts 12:00:00 the day before and continues for 24 hours.", suffix: " ", rank: 1, autocompleteType: "variable", dataType: ""};
          yield {value: "TODAY", title: "Starts 12:00:00 of the current day and continues for 24 hours.", suffix: " ", rank: 1, autocompleteType: "variable", dataType: ""};
          yield {value: "TOMORROW", title: "Starts 12:00:00 after the current day and continues for 24 hours.", suffix: " ", rank: 1, autocompleteType: "variable", dataType: ""};
          yield {value: "LAST_WEEK", title: "Starts 12:00:00 on the first day of the week before the most recent first day of the week and continues for seven full days. First day of the week is determined by your locale.", suffix: " ", rank: 1, autocompleteType: "variable", dataType: ""};
          yield {value: "THIS_WEEK", title: "Starts 12:00:00 on the most recent first day of the week before the current day and continues for seven full days. First day of the week is determined by your locale.", suffix: " ", rank: 1, autocompleteType: "variable", dataType: ""};
          yield {value: "NEXT_WEEK", title: "Starts 12:00:00 on the most recent first day of the week after the current day and continues for seven full days. First day of the week is determined by your locale.", suffix: " ", rank: 1, autocompleteType: "variable", dataType: ""};
          yield {value: "LAST_MONTH", title: "Starts 12:00:00 on the first day of the month before the current day and continues for all the days of that month.", suffix: " ", rank: 1, autocompleteType: "variable", dataType: ""};
          yield {value: "THIS_MONTH", title: "Starts 12:00:00 on the first day of the month that the current day is in and continues for all the days of that month.", suffix: " ", rank: 1, autocompleteType: "variable", dataType: ""};
          yield {value: "NEXT_MONTH", title: "Starts 12:00:00 on the first day of the month after the month that the current day is in and continues for all the days of that month.", suffix: " ", rank: 1, autocompleteType: "variable", dataType: ""};
          yield {value: "LAST_90_DAYS", title: "Starts 12:00:00 of the current day and continues for the last 90 days.", suffix: " ", rank: 1, autocompleteType: "variable", dataType: ""};
          yield {value: "NEXT_90_DAYS", title: "Starts 12:00:00 of the current day and continues for the next 90 days.", suffix: " ", rank: 1, autocompleteType: "variable", dataType: ""};
          yield {value: "LAST_N_DAYS:n", title: "For the number n provided, starts 12:00:00 of the current day and continues for the last n days.", suffix: " ", rank: 1, autocompleteType: "variable", dataType: ""};
          yield {value: "NEXT_N_DAYS:n", title: "For the number n provided, starts 12:00:00 of the current day and continues for the next n days.", suffix: " ", rank: 1, autocompleteType: "variable", dataType: ""};
          yield {value: "NEXT_N_WEEKS:n", title: "For the number n provided, starts 12:00:00 of the first day of the next week and continues for the next n weeks.", suffix: " ", rank: 1, autocompleteType: "variable", dataType: ""};
          yield {value: "N_DAYS_AGO:n", title: "Starts at 12:00:00 AM on the day n days before the current day and continues for 24 hours. (The range doesn’t include today.)", suffix: " ", rank: 1, autocompleteType: "variable", dataType: ""};
          yield {value: "LAST_N_WEEKS:n", title: "For the number n provided, starts 12:00:00 of the last day of the previous week and continues for the last n weeks.", suffix: " ", rank: 1, autocompleteType: "variable", dataType: ""};
          yield {value: "N_WEEKS_AGO:n", title: "Starts at 12:00:00 AM on the first day of the month that started n months before the start of the current month and continues for all the days of that month.", suffix: " ", rank: 1, autocompleteType: "variable", dataType: ""};
          yield {value: "NEXT_N_MONTHS:n", title: "For the number n provided, starts 12:00:00 of the first day of the next month and continues for the next n months.", suffix: " ", rank: 1, autocompleteType: "variable", dataType: ""};
          yield {value: "LAST_N_MONTHS:n", title: "For the number n provided, starts 12:00:00 of the last day of the previous month and continues for the last n months.", suffix: " ", rank: 1, autocompleteType: "variable", dataType: ""};
          yield {value: "N_MONTHS_AGO:n", title: "For the number n provided, starts 12:00:00 of the last day of the previous month and continues for the last n months.", suffix: " ", rank: 1, autocompleteType: "variable", dataType: ""};
          yield {value: "THIS_QUARTER", title: "Starts 12:00:00 of the current quarter and continues to the end of the current quarter.", suffix: " ", rank: 1, autocompleteType: "variable", dataType: ""};
          yield {value: "LAST_QUARTER", title: "Starts 12:00:00 of the previous quarter and continues to the end of that quarter.", suffix: " ", rank: 1, autocompleteType: "variable", dataType: ""};
          yield {value: "NEXT_QUARTER", title: "Starts 12:00:00 of the next quarter and continues to the end of that quarter.", suffix: " ", rank: 1, autocompleteType: "variable", dataType: ""};
          yield {value: "NEXT_N_QUARTERS:n", title: "Starts 12:00:00 of the next quarter and continues to the end of the nth quarter.", suffix: " ", rank: 1, autocompleteType: "variable", dataType: ""};
          yield {value: "LAST_N_QUARTERS:n", title: "Starts 12:00:00 of the previous quarter and continues to the end of the previous nth quarter.", suffix: " ", rank: 1, autocompleteType: "variable", dataType: ""};
          yield {value: "N_QUARTERS_AGO:n", title: "Starts at 12:00:00 AM on the first day of the calendar quarter n quarters before the current calendar quarter and continues to the end of that quarter.", suffix: " ", rank: 1, autocompleteType: "variable", dataType: ""};
          yield {value: "THIS_YEAR", title: "Starts 12:00:00 on January 1 of the current year and continues through the end of December 31 of the current year.", suffix: " ", rank: 1, autocompleteType: "variable", dataType: ""};
          yield {value: "LAST_YEAR", title: "Starts 12:00:00 on January 1 of the previous year and continues through the end of December 31 of that year.", suffix: " ", rank: 1, autocompleteType: "variable", dataType: ""};
          yield {value: "NEXT_YEAR", title: "Starts 12:00:00 on January 1 of the following year and continues through the end of December 31 of that year.", suffix: " ", rank: 1, autocompleteType: "variable", dataType: ""};
          yield {value: "NEXT_N_YEARS:n", title: "Starts 12:00:00 on January 1 of the following year and continues through the end of December 31 of the nth year.", suffix: " ", rank: 1, autocompleteType: "variable", dataType: ""};
          yield {value: "LAST_N_YEARS:n", title: "Starts 12:00:00 on January 1 of the previous year and continues through the end of December 31 of the previous nth year.", suffix: " ", rank: 1, autocompleteType: "variable", dataType: ""};
          yield {value: "N_YEARS_AGO:n", title: "Starts at 12:00:00 AM on January 1 of the calendar year n years before the current calendar year and continues through the end of December 31 of that year.", suffix: " ", rank: 1, autocompleteType: "variable", dataType: ""};
          yield {value: "THIS_FISCAL_QUARTER", title: "Starts 12:00:00 on the first day of the current fiscal quarter and continues through the end of the last day of the fiscal quarter. The fiscal year is defined in the company profile under Setup at Company Profile | Fiscal Year.", suffix: " ", rank: 1, autocompleteType: "variable", dataType: ""};
          yield {value: "LAST_FISCAL_QUARTER", title: "Starts 12:00:00 on the first day of the last fiscal quarter and continues through the end of the last day of that fiscal quarter. The fiscal year is defined in the company profile under Setup at Company Profile | Fiscal Year.", suffix: " ", rank: 1, autocompleteType: "variable", dataType: ""};
          yield {value: "NEXT_FISCAL_QUARTER", title: "Starts 12:00:00 on the first day of the next fiscal quarter and continues through the end of the last day of that fiscal quarter. The fiscal year is defined in the company profile under Setup at Company Profile | Fiscal Year.", suffix: " ", rank: 1, autocompleteType: "variable", dataType: ""};
          yield {value: "NEXT_N_FISCAL_QUARTERS:n", title: "Starts 12:00:00 on the first day of the next fiscal quarter and continues through the end of the last day of the nth fiscal quarter. The fiscal year is defined in the company profile under Setup atCompany Profile | Fiscal Year.", suffix: " ", rank: 1, autocompleteType: "variable", dataType: ""};
          yield {value: "LAST_N_FISCAL_QUARTERS:n", title: "Starts 12:00:00 on the first day of the last fiscal quarter and continues through the end of the last day of the previous nth fiscal quarter. The fiscal year is defined in the company profile under Setup at Company Profile | Fiscal Year.", suffix: " ", rank: 1, autocompleteType: "variable", dataType: ""};
          yield {value: "N_FISCAL_QUARTERS_AGO:n", title: "Starts at 12:00:00 AM on the first day of the fiscal quarter n fiscal quarters before the current fiscal quarter and continues through the end of the last day of that fiscal quarter.", suffix: " ", rank: 1, autocompleteType: "variable", dataType: ""};
          yield {value: "THIS_FISCAL_YEAR", title: "Starts 12:00:00 on the first day of the current fiscal year and continues through the end of the last day of the fiscal year. The fiscal year is defined in the company profile under Setup at Company Profile | Fiscal Year.", suffix: " ", rank: 1, autocompleteType: "variable", dataType: ""};
          yield {value: "LAST_FISCAL_YEAR", title: "Starts 12:00:00 on the first day of the last fiscal year and continues through the end of the last day of that fiscal year. The fiscal year is defined in the company profile under Setup at Company Profile | Fiscal Year.", suffix: " ", rank: 1, autocompleteType: "variable", dataType: ""};
          yield {value: "NEXT_FISCAL_YEAR", title: "Starts 12:00:00 on the first day of the next fiscal year and continues through the end of the last day of that fiscal year. The fiscal year is defined in the company profile under Setup at Company Profile | Fiscal Year.", suffix: " ", rank: 1, autocompleteType: "variable", dataType: ""};
          yield {value: "NEXT_N_FISCAL_YEARS:n", title: "Starts 12:00:00 on the first day of the next fiscal year and continues through the end of the last day of the nth fiscal year. The fiscal year is defined in the company profile under Setup at Company Profile | Fiscal Year.", suffix: " ", rank: 1, autocompleteType: "variable", dataType: ""};
          yield {value: "LAST_N_FISCAL_YEARS:n", title: "Starts 12:00:00 on the first day of the last fiscal year and continues through the end of the last day of the previous nth fiscal year. The fiscal year is defined in the company profile under Setup at Company Profile | Fiscal Year.", suffix: " ", rank: 1, autocompleteType: "variable", dataType: ""};
          yield {value: "N_FISCAL_YEARS_AGO:n", title: "Starts at 12:00:00 AM on the first day of the fiscal year n fiscal years ago and continues through the end of the last day of that fiscal year.", suffix: " ", rank: 1, autocompleteType: "variable", dataType: ""};
        }
        if (field.nillable) {
          yield {value: "null", title: "null", suffix: " ", rank: 1, autocompleteType: "null", dataType: ""};
        }
      })
        .filter(res => res.value.toLowerCase().includes(searchTerm.toLowerCase()) || res.title.toLowerCase().includes(searchTerm.toLowerCase()))
        .toArray()
        .sort(this.resultsSort(searchTerm));
      vm.autocompleteResults = {
        sobjectName,
        isFieldValue,
        contextValueFields,
        title: fieldNames + (ar.length == 0 ? " values (Press Ctrl+Space to load suggestions):" : " values:"),
        results: ar
      };
      return;
    }
    if (isTypeOfWhen) {
      let fieldName = isTypeOfWhen[1];
      vm.autocompleteResults = {
        sobjectName,
        isField: false,
        contextPath,
        title: "typeof suggestions:",
        results: contextSobjectDescribes
          .flatMap(sobjectDescribe => sobjectDescribe.fields)
          .filter(field => field.type != "address" && field.type != "location" && field.relationshipName && field.relationshipName.toLowerCase() == fieldName.toLowerCase())
          .flatMap(function* (field) {
            for (let refto of field.referenceTo) {
              yield {value: refto, title: refto, suffix: " THEN  END", rank: 1, autocompleteType: "object", dataType: ""};
            }
          })
          .toArray()
          .sort(this.resultsSort(searchTerm))
      };
      return;
    }

    let operators = [];
    if (isOperator) {
      operators.push({value: "IN", title: "IN", suffix: "", rank: 1, autocompleteType: "keyword", dataType: ""},
        {value: "INCLUDES(", title: "INCLUDES", suffix: ")", rank: 1, autocompleteType: "keyword", dataType: ""},
        {value: "EXCLUDES(", title: "EXCLUDES", suffix: ")", rank: 1, autocompleteType: "keyword", dataType: ""},
        {value: "LIKE", title: "LIKE", suffix: "", rank: 1, autocompleteType: "keyword", dataType: ""},
        {value: "=", title: "=", suffix: "", rank: 1, autocompleteType: "keyword", dataType: ""},
        {value: "<", title: "<", suffix: "", rank: 1, autocompleteType: "keyword", dataType: ""},
        {value: ">", title: ">", suffix: "", rank: 1, autocompleteType: "keyword", dataType: ""},
        {value: "<=", title: "<=", suffix: "", rank: 1, autocompleteType: "keyword", dataType: ""},
        {value: ">=", title: ">=", suffix: "", rank: 1, autocompleteType: "keyword", dataType: ""},
        {value: "!=", title: "!=", suffix: "", rank: 1, autocompleteType: "keyword", dataType: ""},
        {value: "NOT", title: "NOT", suffix: "", rank: 1, autocompleteType: "keyword", dataType: ""});

    } else if (isBooleanOperator) {
      operators.push({value: "AND", title: "AND", suffix: "", rank: 1, autocompleteType: "keyword", dataType: ""},
        {value: "OR", title: "OR", suffix: "", rank: 1, autocompleteType: "keyword", dataType: ""},
        {value: "GROUP", title: "GROUP BY", suffix: " BY", rank: 1, autocompleteType: "keyword", dataType: ""},
        {value: "ORDER", title: "ORDER BY", suffix: " BY", rank: 1, autocompleteType: "keyword", dataType: ""},
        {value: "LIMIT", title: "LIMIT", suffix: "", rank: 1, autocompleteType: "keyword", dataType: ""},
        {value: "HAVING", title: "HAVING", suffix: "", rank: 1, autocompleteType: "keyword", dataType: ""});
    } else if (isAfterOrderBy) {
      operators.push({value: "ASC", title: "ASC", suffix: "", rank: 1, autocompleteType: "keyword", dataType: ""},
        {value: "DESC", title: "DESC", suffix: "", rank: 1, autocompleteType: "keyword", dataType: ""},
        {value: "HAVING", title: "HAVING", suffix: "", rank: 1, autocompleteType: "keyword", dataType: ""},
        {value: "LIMIT", title: "LIMIT", suffix: "", rank: 1, autocompleteType: "keyword", dataType: ""});
    } else if (isAfterGroupBy) {
      operators.push({value: "HAVING", title: "HAVING", suffix: "", rank: 1, autocompleteType: "keyword", dataType: ""},
        {value: "LIMIT", title: "LIMIT", suffix: "", rank: 1, autocompleteType: "keyword", dataType: ""},
        {value: "ORDER", title: "ORDER BY", suffix: " BY", rank: 1, autocompleteType: "keyword", dataType: ""},
        {value: "ROLLUP", title: "ROLLUP", suffix: "", rank: 1, autocompleteType: "keyword", dataType: ""});
    } else if (isTypeOfEnd) {
      operators.push({value: "WHEN", title: "WHEN", suffix: "", rank: 1, autocompleteType: "keyword", dataType: ""});
      operators.push({value: "END", title: "END", suffix: "", rank: 1, autocompleteType: "keyword", dataType: ""});
    }
    if (lastIsPolymorph) {
      operators.push({value: "type", title: "type", suffix: (isAfterWhere || isAfterGroupBy || isAfterOrderBy) ? " " : ", ", rank: 1, autocompleteType: "fieldName", dataType: "string"});
    }
    let prepend = new Enumerable(operators)
      .filter(fn => fn.value.toLowerCase().startsWith(searchTerm.toLowerCase()));
      // Autocomplete field names and functions
    if (ctrlSpace) {
      let ar = contextSobjectDescribes
        .flatMap(sobjectDescribe => sobjectDescribe.fields)
        .filter(field => field.name.toLowerCase().includes(searchTerm.toLowerCase()) || field.label.toLowerCase().includes(searchTerm.toLowerCase()))
        .filter(field => field.type != "address" && field.type != "location")
        .map(field => contextPath + field.name)
        .toArray();
      if (ar.length > 0) {
        vm.editor.focus();
        vm.applyEdit(ar.join(", ") + (isAfterWhere ? " " : ""), selStart - contextPath.length, selEnd, "end");
      }
      vm.editorAutocompleteHandler();
      return;
    }
    vm.autocompleteResults = {
      sobjectName,
      isField: true,
      contextPath,
      title: contextSobjectDescribes.map(sobjectDescribe => sobjectDescribe.name).toArray().join(", ") + " fields suggestions:",
      results: contextSobjectDescribes
        .flatMap(sobjectDescribe => sobjectDescribe.fields)
        .filter(field => field.type != "address" && field.type != "location")
        .flatMap(function* (field) {
          yield {value: field.name, title: field.label, suffix: (isAfterWhere || isAfterGroupBy || isAfterOrderBy) ? " " : ", ", rank: 2, autocompleteType: "fieldName", dataType: field.type};
          if (field.relationshipName) {
            yield {value: field.relationshipName + ".", title: field.label, suffix: "", rank: 2, autocompleteType: "relationshipName", dataType: ""};
            if (field.referenceTo != null && field.referenceTo.length > 1) {
              yield {value: "TYPEOF " + field.relationshipName, title: "TYPEOF " + field.label, suffix: " WHEN ", rank: 3, autocompleteType: "variable", dataType: ""};
            }
          }
        })
        .filter(field => field.value.toLowerCase().includes(searchTerm.toLowerCase()) || field.title.toLowerCase().includes(searchTerm.toLowerCase()))
        .concat(prepend)
        .concat(
          new Enumerable(["FIELDS(ALL)", "FIELDS(STANDARD)", "FIELDS(CUSTOM)", "AVG", "COUNT", "COUNT_DISTINCT", "MIN", "MAX", "SUM", "CALENDAR_MONTH", "CALENDAR_QUARTER", "CALENDAR_YEAR", "DAY_IN_MONTH", "DAY_IN_WEEK", "DAY_IN_YEAR", "DAY_ONLY", "FISCAL_MONTH", "FISCAL_QUARTER", "FISCAL_YEAR", "HOUR_IN_DAY", "WEEK_IN_MONTH", "WEEK_IN_YEAR", "convertTimezone", "toLabel", "convertCurrency", "FORMAT", "GROUPING"])
            .filter(fn => fn.toLowerCase().startsWith(searchTerm.toLowerCase()))
            .map(fn => {
              if (fn.includes(")")) { //Exception to easily support functions with hardcoded parameter options
                return {value: fn, title: fn, suffix: "", rank: 3, autocompleteType: "variable", dataType: ""};
              } else {
                return {value: fn, title: fn + "()", suffix: "(", rank: 3, autocompleteType: "variable", dataType: ""};
              }
            })
        )
        .toArray()
        .sort(this.resultsSort(searchTerm))
    };
  }

  autocompleteRelation(ctx, suggestRelation) {
    let useToolingApi = ctx.vm.queryTooling;
    let selStart = ctx.vm.editor.selectionStart;
    let selEnd = ctx.vm.editor.selectionEnd;
    let query = ctx.vm.editor.value;
    let searchTerm = selStart != selEnd
      ? query.substring(selStart, selEnd)
      : query.substring(0, selStart).match(/[a-zA-Z0-9_]*$/)[0];
    selStart = selEnd - searchTerm.length;

    let {sobjectStatus, sobjectDescribe} = ctx.vm.describeInfo.describeSobject(useToolingApi, ctx.parentSObjectName);
    if (!sobjectDescribe) {
      switch (sobjectStatus) {
        case "loading":
          ctx.vm.autocompleteResults = {
            sobjectName: ctx.parentSObjectName,
            title: "Loading " + ctx.parentSObjectName + " metadata...",
            results: []
          };
          return;
        case "loadfailed":
          ctx.vm.autocompleteResults = {
            sobjectName: ctx.parentSObjectName,
            title: "Loading " + ctx.parentSObjectName + " metadata failed.",
            results: [{value: "Retry", title: "Retry", reload: true}]
          };
          return;
        case "notfound":
          ctx.vm.autocompleteResults = {
            sobjectName: ctx.parentSObjectName,
            title: "Unknown object: " + ctx.parentSObjectName,
            results: []
          };
          return;
        default:
          ctx.vm.autocompleteResults = {
            sobjectName: ctx.parentSObjectName,
            title: "Unexpected error for object: " + ctx.parentSObjectName + ": " + sobjectStatus,
            results: []
          };
          return;
      }
    }
    let contextSobjectDescribes = new Enumerable([sobjectDescribe]);
    let ar = contextSobjectDescribes
      .flatMap(sobjectDescribe => sobjectDescribe.childRelationships)
      .filter(relation => relation.relationshipName && (!ctx.fromObject || relation.relationshipName.toLowerCase().startsWith(ctx.fromObject.toLowerCase())))
      .map(rel => ({value: rel.relationshipName, title: rel.relationshipName + "(" + rel.childSObject + "." + rel.field + ")", suffix: " ", rank: 1, autocompleteType: "object", dataType: rel.childSObject}))
      .toArray()
      .sort(this.resultsSort(searchTerm));
    if (ctx.ctrlSpace) {
      if (ar.length > 0) {
        let rel = ar[0];
        ctx.sobjectName = rel.dataType;
      }
      this.selectSuggestion();
      return;
    }
    if (suggestRelation) {
      ctx.vm.autocompleteResults = {
        sobjectName: ctx.parentSObjectName,
        title: "Relations suggestions:",
        results: ar
      };
    } else {
      ctx.sobjectName = ar
        .filter(relation => relation.value && (ctx.fromObject && relation.value.toLowerCase() == ctx.fromObject.toLowerCase()))
        .map(rel => rel.dataType).shift();
    }
    return;
  }

  /**
   * SOQL query autocomplete handling.
   * Put caret at the end of a word or select some text to autocomplete it.
   * Searches for both label and API name.
   * Autocompletes sobject names after the "from" keyword.
   * Autocompletes field names, if the "from" keyword exists followed by a valid object name.
   * Supports relationship fields.
   * Autocompletes field values (picklist values, date constants, boolean values).
   * Autocompletes any textual field value by performing a Salesforce API query when Ctrl+Space is pressed.
   * Inserts all autocomplete field suggestions when Ctrl+Space is pressed.
   * Supports subqueries in where clauses, but not in select clauses.
   */
  editorAutocompleteHandler(e = {}) {
    let vm = this; // eslint-disable-line consistent-this
    let useToolingApi = vm.queryTooling;
    let query = vm.editor.value;
    let selStart = vm.editor.selectionStart;
    let selEnd = vm.editor.selectionEnd;
    let ctrlSpace = e.ctrlSpace;
    if (e.inputType == "insertLineBreak") {
      let lastLine = query.substring(0, selStart - 1);//remove inserted break
      lastLine = lastLine.substring(lastLine.lastIndexOf("\n") + 1);
      let m = lastLine.match(/^\s+/);
      if (m) {
        vm.applyEdit(m[0], selStart, selEnd, "end");
      }
    }
    if (this.isSearchMode()) {
      this.searchAutocompleteHandler(e);
      return;
    } else if (this.isGraphMode()) {
      this.graphqlAutocompleteHandler();
      return;
    }

    // Skip the calculation when no change is made. This improves performance and prevents async operations (Ctrl+Space) from being canceled when they should not be.
    let newAutocompleteState = [useToolingApi, query, selStart, selEnd].join("$");
    if (newAutocompleteState == vm.autocompleteState && !ctrlSpace && !e.newDescribe) {
      return;
    }
    vm.autocompleteState = newAutocompleteState;

    // Cancel any async operation since its results will no longer be relevant.
    if (vm.autocompleteProgress.abort) {
      vm.autocompleteProgress.abort();
    }

    // Find the token we want to autocomplete. This is the selected text, or the last word before the cursor.
    let searchTerm = selStart != selEnd
      ? query.substring(selStart, selEnd)
      : query.substring(0, selStart).match(/[a-zA-Z0-9_]*$/)[0];
    selStart = selEnd - searchTerm.length;

    let sobjectName, isAfterFrom;
    // Find out what sobject we are querying, by using the word after the "from" keyword.
    let fromRegEx = /(^|\s)from\s+([a-z0-9_]*)/gi;
    let fromKeywordMatch;
    let fromIdx = 0;
    //skip subquery by checking that we have same number of open and close parenthesis before
    while ((fromKeywordMatch = fromRegEx.exec(query)) !== null) {
      fromIdx = fromKeywordMatch.index + fromKeywordMatch[0].length;
      let beforeFrom = query.substring(0, fromKeywordMatch.index);
      let openParenthesisSplit = beforeFrom.split("(");
      if (sobjectName //in sub query after from
        && isAfterFrom
        && selStart > beforeFrom.toLowerCase().lastIndexOf("select") // after start of subquery
        && selStart <= fromKeywordMatch.index + query.substring(fromKeywordMatch.index).indexOf(")")) {
        sobjectName = fromKeywordMatch[2];
        isAfterFrom = selStart > fromKeywordMatch.index + 1;
        break;
      }
      if (!beforeFrom
        || (openParenthesisSplit.length == beforeFrom.split(")").length) // same number of open and close parenthesis = no more in subquery
        || !openParenthesisSplit[openParenthesisSplit.length - 1].trim().toLowerCase().startsWith("select")) { // not a subquery
        sobjectName = fromKeywordMatch[2];
        isAfterFrom = selStart > fromKeywordMatch.index + 1;
      }
    }
    // If we are just after the last "from" keyword, autocomplete the sobject name
    fromRegEx = /(^|\s)from\s*$/gi;
    let fromKeywordMatch2 = fromRegEx.exec(query.substring(0, selStart));
    if (fromKeywordMatch2) {
      let beforeFrom = query.substring(0, fromKeywordMatch2.index);
      let openParenthesisSplit = beforeFrom.split("(");
      //not in subquery before main from
      if (!beforeFrom //nothing before
        || (beforeFrom.split("(").length == beforeFrom.split(")").length) //not in subquery before main from
        || !openParenthesisSplit[openParenthesisSplit.length - 1].trim().toLowerCase().startsWith("select")
        || isAfterFrom) { // after main from => Id IN (SELECT Id...)
        this.autocompleteObject(vm, false);
        return;
      }
    }
    if (!sobjectName) {
      if (query.substring(0, selStart).toLowerCase().indexOf("select") < 0) {
        vm.autocompleteResults = {
          sobjectName: "",
          title: "",
          results: [{value: "SELECT", title: "SELECT", suffix: " ", rank: 1, autocompleteType: "keyword", dataType: ""},
            {value: "FIND", title: "FIND (SOSL)", suffix: " ", rank: 2, autocompleteType: "keyword", dataType: ""},
            {value: "{", title: "{ (graphql)", suffix: " ", rank: 3, autocompleteType: "keyword", dataType: ""}
          ]
        };
        return;
      } else if (selStart <= query.toLowerCase().indexOf("from") || query.substring(0, selStart).match(/select\s+[a-zA-Z0-9_]+\s/gi)) {
        vm.autocompleteResults = {
          sobjectName: "",
          title: "",
          results: [{value: "FROM", title: "FROM", suffix: " ", rank: 1, autocompleteType: "keyword", dataType: ""}]
        };
        return;
      } else {
        vm.autocompleteResults = {
          sobjectName: "",
          title: "",
          results: [{value: "Id", title: "Id", suffix: " ", rank: 1, autocompleteType: "fieldName", dataType: ""}]
        };
        return;
      }
    }
    let ctx = {vm, ctrlSpace, query, selStart, sobjectName, isAfterFrom, fromIdx};
    if (isAfterFrom || !this.parseSubQuery(ctx)) {
      if (ctx.isAfterFrom && query.substring(ctx.fromIdx, selStart).trim() == "") {
        vm.autocompleteResults = {
          sobjectName: "",
          title: "",
          results: [{value: "WHERE", title: "WHERE", suffix: " ", rank: 1, autocompleteType: "keyword", dataType: ""},
            {value: "GROUP", title: "GROUP BY", suffix: " BY", rank: 1, autocompleteType: "keyword", dataType: ""},
            {value: "ORDER", title: "ORDER BY", suffix: " BY", rank: 1, autocompleteType: "keyword", dataType: ""},
            {value: "LIMIT", title: "LIMIT", suffix: "", rank: 1, autocompleteType: "keyword", dataType: ""},
            {value: "HAVING", title: "HAVING", suffix: "", rank: 1, autocompleteType: "keyword", dataType: ""}]
        };
        return;
      }
      this.autocompleteField(vm, ctrlSpace, ctx.sobjectName, ctx.isAfterFrom);
    }
  }
  parseSubQuery(ctx) {
    // If we are in a subquery, try to detect that.
    let subQueryRegExp = /\((\s*select.*?)(\sfrom\s+)([a-z0-9_]*)(\s*.*)\)/gi;
    let subQuery = ctx.query;
    let fromKeywordMatch;
    while ((fromKeywordMatch = subQueryRegExp.exec(subQuery)) !== null) {
      ctx.fromIdx = fromKeywordMatch.index + fromKeywordMatch[1].length + fromKeywordMatch[2].length + fromKeywordMatch[3].length;
      if (fromKeywordMatch
        && fromKeywordMatch.index < ctx.selStart
        && fromKeywordMatch.index + fromKeywordMatch[0].length > ctx.selStart) {
        ctx.parentSObjectName = ctx.sobjectName;
        ctx.fromObject = fromKeywordMatch[3];
        ctx.isAfterFrom = false;
        if (ctx.fromObject === undefined){
          ctx.fromObject = "";
        }

        if (fromKeywordMatch.index + fromKeywordMatch[1].length + 1 >= ctx.selStart){
          //in select : grab relation link for ctx
          this.autocompleteRelation(ctx, false);
          subQueryRegExp = /\((\s*select.*\sfrom\s+)([a-z0-9_]*)(\s*.*)\)/gmi;
          subQuery = ctx.query.substring(0, fromKeywordMatch.index) + "(" + fromKeywordMatch[1];
          if (!ctx.sobjectName){
            ctx.sobjectName = ctx.parentSObjectName;
          }
        } else if (fromKeywordMatch.index + fromKeywordMatch[1].length + fromKeywordMatch[2].length > ctx.selStart){
          return true;
        } else if (fromKeywordMatch.index + fromKeywordMatch[1].length + fromKeywordMatch[2].length + fromKeywordMatch[3].length >= ctx.selStart){
          this.autocompleteRelation(ctx, true);
          return true;
        } else { // after from
          this.autocompleteRelation(ctx, false);
          if (!ctx.sobjectName){
            ctx.sobjectName = ctx.parentSObjectName;
            this.autocompleteRelation(ctx, true);
            return true;
          }
          ctx.isAfterFrom = true;
          return false;
        }
      }
    }
    return false;
  }
  nextWord(sentence, ctx) {
    //string literals may be empty and contain escaped quotes ('', 'O\'Brien')
    let regex = /^\s*([a-z0-9_.]+|'(?:[^'\\]|\\.)*'|,|\(|\)|[<>!]=?|=)/i;
    if (!sentence) {
      ctx.value = "";
      ctx.pos++;
      return;
    }
    let match = regex.exec(sentence.substring(ctx.pos));
    if (match) {
      ctx.value = match[1];
      ctx.pos += match.index + match[0].length;
      return;
    }
    ctx.value = "";
    ctx.pos++;
    return;
  }

  extractColumnFromQuery(query, ctx) {
    if (!ctx) {
      ctx = {value: "", pos: 0};
    }
    this.nextWord(query, ctx);
    let result = {fields: [], objectName: ""};
    if (!ctx.value) {
      return result;
    }
    if (ctx.value.toLowerCase() != "select") {
      return result;
    }
    this.nextWord(query, ctx);
    let expressionIndex = 0;
    let fieldIndex = 0;
    //parse field and subquery
    while (ctx.value && ctx.value.toLowerCase() != "from") {
      let field = {name: ctx.value, position: fieldIndex};
      fieldIndex++;
      if (ctx.value == "(") {
        let subqry = this.extractColumnFromQuery(query, ctx);
        subqry.name = subqry.objectName;
        subqry.position = field.position;
        field = subqry;
        //skip end parenthesis
        this.nextWord(query, ctx);
      } else { //regular field
        this.nextWord(query, ctx);
        if (ctx.value == "(") { //function
          while (ctx.value && ctx.value != ")") {
            this.nextWord(query, ctx);
          }
          if (ctx.value != ",") { //alias
            field.name = ctx.value;
            this.nextWord(query, ctx);
          } else {
            field.name = "expr" + expressionIndex;
            expressionIndex++;
          }
        }
      }
      if (ctx.value == ",") {
        this.nextWord(query, ctx);
      }
      result.fields.push(field);
    }
    if (ctx.value.toLowerCase() == "from") {
      this.nextWord(query, ctx);
      result.objectName = ctx.value;
    }
    this.nextWord(query, ctx);
    let deep = 0;
    while (ctx.value) {
      if (ctx.value == "(") {
        deep++;
      }
      if (ctx.value == ")") {
        if (deep == 0) {
          return result;
        }
        deep--;
      }
      this.nextWord(query, ctx);
    }
    return result;
  }

  // Like nextWord, but a character it does not know (e.g. ":" in LAST_N_DAYS:30, "*", "-", "%") is returned as a token
  // instead of ending the query, with raw = true and spaceBefore telling if it was preceded by a space in the query
  nextFormatToken(query, ctx) {
    let start = ctx.pos;
    let rest = query.substring(start);
    ctx.spaceBefore = /^\s/.test(rest);
    this.nextWord(query, ctx);
    ctx.raw = false;
    if (!ctx.value) {
      let unknown = /^\s*(\S)/.exec(rest);
      if (unknown) {
        ctx.value = unknown[1];
        ctx.pos = start + unknown[0].length;
        ctx.raw = true;
      }
    }
  }

  formatQuery(query) {
    let ctx = {value: "", pos: 0};
    let formatedQuery = "";
    this.nextFormatToken(query, ctx);
    let fieldCount = 0;
    let indent = 0;
    let previousRaw = false;
    while (ctx.value) {
      switch (ctx.value.toLowerCase()){
        case "select":
          fieldCount = 0;
          formatedQuery += "SELECT ";
          indent++;
          break;
        case "(":
          fieldCount = 0;
          formatedQuery += "\n" + "  ".repeat(indent) + "(" + "\n" + "  ".repeat(indent + 1);
          indent++;
          break;
        case ")":
          fieldCount = 0;
          indent--;
          formatedQuery += "\n" + "  ".repeat(indent) + ")";
          break;
        case ",":
          fieldCount++;
          if (fieldCount >= 4) {
            formatedQuery += ",\n" + "  ".repeat(indent);
            fieldCount = 0;
          } else {
            formatedQuery += ",";
          }
          break;
        case "from":
          indent--;
          //TO force space after from where ...
          fieldCount = 1;
          formatedQuery += "\n" + "  ".repeat(indent) + ctx.value.toUpperCase();
          break;
        case "and":
        case "or":
        case "where":
        case "limit":
        case "order":
        case "group":
        case "find":
        case "returning":
        case "offset":
        case "with":
          formatedQuery += "\n" + "  ".repeat(indent) + ctx.value.toUpperCase();
          break;
        default:
          //next to an unknown character, keep the spacing of the query (LAST_N_DAYS:30 must stay in one piece)
          formatedQuery += (fieldCount && ((!ctx.raw && !previousRaw) || ctx.spaceBefore) ? " " : "") + ctx.value;
          break;
      }
      previousRaw = ctx.raw;
      this.nextFormatToken(query, ctx);
    }
    return formatedQuery;
  }

  async generateSOQLWithAI(description) {
    if (!description || description.trim() === "") {
      this.aiError = "Please enter a description of the desired SOQL query.";
      this.didUpdate();
      return;
    }

    const selectedProvider = localStorage.getItem("aiProvider_selected") || "";
    const apiKey = selectedProvider === "agentforce" ? null : localStorage.getItem(`aiProvider_${selectedProvider}_apiKey`);
    const promptTemplateName = selectedProvider === "agentforce" ? localStorage.getItem("aiProvider_agentforce_promptTemplateName") : null;

    if (!selectedProvider) {
      this.aiError = "No AI provider configured. Please configure one in the options.";
      this.didUpdate();
      return;
    } else if (selectedProvider === "agentforce") {
      if (!promptTemplateName || promptTemplateName.trim() === "") {
        this.aiError = "Prompt template name not configured for AgentForce. Please configure it in the options.";
        this.didUpdate();
        return;
      }
    } else if (!apiKey || apiKey.trim() === "") {
      this.aiError = `API key not configured for ${this.aiAssistant.providers[selectedProvider]?.name || selectedProvider}. Please configure it in the options.`;
      this.didUpdate();
      return;
    }

    this.aiGenerating = true;
    this.aiError = null;
    this.didUpdate();

    try {
      // Récupérer la liste des objets disponibles pour le contexte
      let availableObjects = [];
      if (this.describeInfo && this.describeInfo.sobjects) {
        availableObjects = Array.from(this.describeInfo.sobjects.values())
          .slice(0, 50)
          .map(obj => ({name: obj.name, label: obj.label}));
      }

      const context = {
        availableObjects,
        currentQuery: this.editor ? this.editor.value : null,
        describeInfo: this.describeInfo, // Pass describeInfo for RAG
        promptTemplateName // Pass promptTemplateName for AgentForce
      };

      const soqlQuery = await this.aiAssistant.generateSOQL(
        description,
        selectedProvider,
        apiKey,
        context
      );

      if (this.editor) {
        this.editor.value = soqlQuery;
        this.editHistory.record();
        this.editorAutocompleteHandler();
      }

      this.aiError = null;
    } catch (error) {
      console.error("Error generating SOQL:", error);
      this.aiError = error.message || "Error generating SOQL query.";
    } finally {
      this.aiGenerating = false;
      this.didUpdate();
    }
  }

  cleanupQuery(query, vm) {
    let remaining = query;
    let commentRegEx = /(\/\/|\/\*|'|,\s*,|,\s*FROM\s+)/gi;
    let commentMatch;
    let finalQuery = "";
    let endIndex;
    let newQuery = "";
    //skip subquery by checking that we have same number of open and close parenthesis before
    while ((commentMatch = commentRegEx.exec(remaining)) !== null) {
      switch (commentMatch[1]) {
        case "//":{
          finalQuery += remaining.substring(0, commentMatch.index);
          newQuery += remaining.substring(0, commentMatch.index + 2);
          remaining = remaining.substring(commentMatch.index + 2);
          endIndex = remaining.indexOf("\n");
          if (endIndex > -1) {
            newQuery += remaining.substring(0, endIndex + 1);
            remaining = remaining.substring(endIndex + 1);
          } else {
            newQuery += remaining;
            remaining = "";
          }
          break;
        }
        case "/*":{
          finalQuery += remaining.substring(0, commentMatch.index);
          newQuery += remaining.substring(0, commentMatch.index + 2);
          remaining = remaining.substring(commentMatch.index + 2);
          endIndex = remaining.indexOf("*/");
          if (endIndex > -1) {
            newQuery += remaining.substring(0, endIndex + 2);
            remaining = remaining.substring(endIndex + 2);
          } else {
            newQuery += remaining;
            remaining = "";
          }
          break;
        }
        case "'": {
          finalQuery += remaining.substring(0, commentMatch.index + 1);
          newQuery += remaining.substring(0, commentMatch.index + 1);
          remaining = remaining.substring(commentMatch.index + 1);
          //closing quote, the string may be empty ('') and contain escaped characters ('O\'Brien')
          let match = remaining.match(/^(?:[^'\\]|\\.)*'/);
          if (match) {
            endIndex = match[0].length - 1;
          } else {
            endIndex = -1;
          }
          if (endIndex > -1) {
            finalQuery += remaining.substring(0, endIndex + 1);
            newQuery += remaining.substring(0, endIndex + 1);
            remaining = remaining.substring(endIndex + 1);
          } else {
            newQuery += remaining;
            remaining = "";
          }
          break;
        }
        default: {
          //comma before from
          if (commentMatch[1] && commentMatch[1].includes("FROM")) {
            finalQuery += remaining.substring(0, commentMatch.index) + commentMatch[1].substring(1);
            newQuery += remaining.substring(0, commentMatch.index) + commentMatch[1].substring(1);
            remaining = remaining.substring(commentMatch.index + commentMatch[1].length);
          } else { //double comma
            finalQuery += remaining.substring(0, commentMatch.index) + commentMatch[1].substring(1);
            newQuery += remaining.substring(0, commentMatch.index) + commentMatch[1].substring(1);
            remaining = remaining.substring(commentMatch.index + commentMatch[1].length);
          }
          break;
        }
      }
      //reset regex index
      commentRegEx = /(\/\/|\/\*|'|,\s*,|,\s*FROM\s+)/gi;
    }
    finalQuery += remaining;
    newQuery += remaining;
    if (query != newQuery) {
      vm.editor.value = newQuery;
    }
    return finalQuery;
  }
  sliceArrayIntoGroups(arr, size) {
    //a size below 1 would never move forward
    size = Math.max(1, Math.floor(+size) || 1);
    let step = 0;
    let sliceArr = [];
    let len = arr.length;
    while (step < len) {
      sliceArr.push(arr.slice(step, step += size));
    }
    return sliceArr;
  }
  applyEdit(value, selectionStart, selectionEnd, mode = "preserve") {
    if (this.editor) {
      this.editor.setRangeText(value, selectionStart, selectionEnd, mode);
      this.editHistory.record();
    }
  }
  undoEdit() {
    this.editHistory.undo();
  }
  redoEdit() {
    this.editHistory.redo();
  }
  handleEditorChange(mergeTyping) {
    this.editHistory.record(mergeTyping);
  }
  doExport() {
    let vm = this; // eslint-disable-line consistent-this

    // Handle Bulk API separately
    if (vm.apiType === "bulk") {
      vm.doBulkExport();
      return;
    }

    let exportedData = new RecordTable(st => { vm.exportStatus = st; }, vm);
    exportedData.isTooling = vm.queryTooling || vm.apiType === "tooling";
    exportedData.describeInfo = vm.describeInfo;
    exportedData.sfHost = vm.sfHost;
    vm.initPerf();
    let query = this.cleanupQuery(vm.editor.value, vm);
    //read once: the editor can be changed while the export runs
    let queryText = vm.editor.value;
    let queryMethod = vm.getQueryMethod();
    let searchMode = queryMethod == "search";
    let graphMode = queryMethod == "graphql";
    let graphqlErrors = [];
    vm.exportStopped = false;
    vm.columnIndex = this.extractColumnFromQuery(query);
    function onError(error) {
      console.error(error);
      if (error && error.name == "Unauthorized") {
        let rootEl = document.getElementById("insext");
        let popupEl = document.getElementsByClassName("insext-popup-iframe")[0];
        const allowedOrigin = chrome.runtime.getURL("").replace(/\/$/, "");
        popupEl.contentWindow.postMessage({
          showInvalidTokenBanner: true
        }, allowedOrigin);
        rootEl.classList.add("insext-active");
      }
      vm.isWorking = false;
      vm.exportStatus = "Error";
      vm.exportError = "UNEXPECTED EXCEPTION:" + error;
      vm.exportedData = null;
      vm.markPerf();
      vm.updatedExportedData();
    }
    // batchInfo, for a query run in batches ($1 replaced by a range of the variable data): {index, count, totalBefore}
    function batchHandler(batch, batchInfo = null) {
      return batch.catch(err => {
        if (err.name == "AbortError") {
          //empty result in the shape of each mode (SOQL, SOSL, GraphQL)
          return {records: [], searchRecords: [], data: {uiapi: {query: {}}}, done: true, totalSize: -1, aborted: true};
        }
        throw err;
      }).then(data => {
        if (graphMode && !data.aborted) {
          let messages = (data.errors || []).map(error => error.message);
          if (!data.data || !data.data.uiapi) {
            //GraphQL errors come with a 200 status, and no data when the query is invalid
            let err = new Error(messages.join("\n") || "No data in the GraphQL response");
            err.name = "SalesforceRestError";
            throw err;
          }
          //partial data: some fields failed, keep the messages to show them with the result
          graphqlErrors.push(...messages);
        }
        return data;
      }).then(async data => {
        let total;
        let recs;
        if (searchMode) {
          await exportedData.addToTable(data.searchRecords);
          recs = exportedData.records.length;
          total = exportedData.totalSize;
        } else if (graphMode) {
          let records = [];
          //uiapi.query gives records, uiapi.aggregate gives the aggregated values of each group
          for (const mode of ["query", "aggregate"]) {
            let objects = data.data.uiapi[mode] || {};
            for (const sobjectType in objects) {
              for (const edge of (objects[sobjectType] && objects[sobjectType].edges) || []) {
                let node = mode == "aggregate" ? edge.node && edge.node.aggregate : edge.node;
                records.push(Object.assign({attributes: {type: sobjectType}}, graphqlNodeToRecord(node)));
              }
            }
          }
          await exportedData.addToTable(records);
          recs = exportedData.records.length;
          total = exportedData.totalSize;
        } else {
          await exportedData.addToTable(data.records);
          recs = exportedData.records.length;
          total = exportedData.totalSize;
          if (data.totalSize != -1) {
            //with batches, the total adds the totals of the previous batches
            exportedData.totalSize = (batchInfo ? batchInfo.totalBefore : 0) + data.totalSize;
            total = exportedData.totalSize;
          }
        }
        let stopped = data.aborted || vm.exportStopped;
        if (!searchMode && !graphMode && !data.done && !stopped) {
          let pr = batchHandler(sfConn.rest(data.nextRecordsUrl, {progressHandler: vm.exportProgress}), batchInfo);
          vm.isWorking = true;
          vm.exportStatus = `Exporting... Completed ${recs} of ${total} record${s(total)}.`;
          vm.exportError = null;
          vm.exportedData = exportedData;
          vm.markPerf();
          vm.updatedExportedData();
          vm.didUpdate();
          return pr;
        }
        if (batchInfo && batchInfo.index < batchInfo.count - 1 && !stopped) {
          //more batches to run: the export is not finished
          vm.isWorking = true;
          vm.exportStatus = `Exporting... Completed batch ${batchInfo.index + 1} of ${batchInfo.count}, ${recs} record${s(recs)}.`;
          vm.exportError = null;
          vm.exportedData = exportedData;
          vm.markPerf();
          vm.updatedExportedData();
          vm.didUpdate();
          return null;
        }
        //save query with comments
        vm.queryHistory.add({query: queryText, useToolingApi: exportedData.isTooling, apiType: vm.apiType});
        if (recs == 0) {
          vm.isWorking = false;
          vm.exportStatus = "No data exported." + (total > 0 ? ` ${total} record${s(total)}.` : "");
          vm.exportError = null;
          vm.exportedData = exportedData;
          vm.markPerf();
          vm.updatedExportedData();
          return null;
        }
        vm.isWorking = false;
        vm.exportStatus = `Exported ${recs}${recs !== total ? (" of " + total) : ""} record${s(recs)}`
          + (stopped ? ". Stopped." : "")
          + (graphqlErrors.length > 0 ? ". GraphQL errors: " + graphqlErrors.join(" | ") : "");
        vm.exportError = null;
        vm.exportedData = exportedData;
        vm.markPerf();
        vm.updatedExportedData();
        return null;
      }, err => {
        if (err.name != "SalesforceRestError") {
          throw err; // not a SalesforceRestError
        }
        let recs = exportedData.records.length;
        let total = exportedData.totalSize;
        if (total != -1) {
          // We already got some data. Show it, and indicate that not all data was exported
          vm.isWorking = false;
          vm.exportStatus = `Exported ${recs} of ${total} record${s(total)}. Stopped by error.`;
          vm.exportError = null;
          vm.exportedData = exportedData;
          vm.updatedExportedData();
          vm.markPerf();
          return null;
        }
        vm.isWorking = false;
        vm.exportStatus = "Error";
        vm.exportError = err.message;
        vm.exportedData = null;
        vm.updatedExportedData();
        return null;
      });
    }
    if (vm.variableData && vm.variableData.length > 0) {
      if (vm.batchSizeError()) {
        vm.isWorking = false;
        vm.exportStatus = "Error";
        vm.exportError = "Batch size: " + vm.batchSizeError();
        vm.updatedExportedData();
        return;
      }
      //one batch after the other: the status and the total stay right, and the org is not flooded with parallel queries
      let batches = vm.sliceArrayIntoGroups(vm.variableData, vm.batchSize);
      vm.spinFor((async () => {
        for (let index = 0; index < batches.length; index++) {
          let subquery = query.replace("$1", batches[index].join(","));
          let totalBefore = Math.max(exportedData.totalSize, 0);
          await batchHandler(vm.callRest(subquery, queryMethod), {index, count: batches.length, totalBefore}).catch(onError);
          if (!vm.isWorking || vm.exportStopped) {
            break; // stopped, or failed
          }
        }
      })());
    } else {
      vm.spinFor(batchHandler(vm.callRest(query, queryMethod))
        .catch(onError));
    }

    vm.setResultsFilter("");
    vm.resultsFilterField = "";
    vm.resultsFilterOperator = "contains";
    vm.isWorking = true;
    vm.exportStatus = "Exporting...";
    vm.exportError = null;
    vm.exportedData = exportedData;
    vm.updatedExportedData();
  }

  async doBulkExport() {
    let vm = this; // eslint-disable-line consistent-this
    vm.initPerf();
    let query = this.cleanupQuery(vm.editor.value, vm);

    function onError(error) {
      console.error(error);
      if (error && error.name == "Unauthorized") {
        let rootEl = document.getElementById("insext");
        let popupEl = document.getElementsByClassName("insext-popup-iframe")[0];
        const allowedOrigin = chrome.runtime.getURL("").replace(/\/$/, "");
        popupEl.contentWindow.postMessage({
          showInvalidTokenBanner: true
        }, allowedOrigin);
        rootEl.classList.add("insext-active");
      }
      vm.isWorking = false;
      vm.exportStatus = "Error";
      vm.exportError = "UNEXPECTED EXCEPTION:" + error;
      vm.bulkJobId = null;
      vm.bulkJobStatus = null;
      vm.markPerf();
      vm.didUpdate();
    }

    try {
      vm.isWorking = true;
      vm.exportStatus = "Creating bulk query job...";
      vm.exportError = null;
      vm.exportedData = null; // Don't use ScrollTable for bulk
      vm.didUpdate();

      const job = await vm.createBulkQueryJob(query);
      vm.bulkJobId = job.id;
      vm.bulkJobStatus = job.state;

      // Save query to history
      vm.queryHistory.add({query: vm.editor.value, useToolingApi: false, apiType: "bulk"});

      // Start polling
      vm.startBulkJobPolling(job.id);
      vm.exportStatus = `Bulk Query job created. Status: ${job.state}...`;
      vm.markPerf();
      vm.didUpdate();
    } catch (error) {
      onError(error);
    }
  }
  stopExport() {
    //checked between pages and batches: aborting only cancels the request in progress
    this.exportStopped = true;
    if (this.bulkPollInterval) {
      clearInterval(this.bulkPollInterval);
      this.bulkPollInterval = null;
      this.isWorking = false;
      this.exportStatus = "Bulk Query stopped.";
      this.exportError = null;
      //abort the job, so that Salesforce stops processing it
      if (this.bulkJobId) {
        sfConn.rest("/services/data/v" + apiVersion + "/jobs/query/" + this.bulkJobId, {method: "PATCH", body: {state: "Aborted"}})
          .then(() => { this.bulkJobStatus = "Aborted"; this.didUpdate(); })
          .catch(err => console.warn("Could not abort the bulk job", err));
      }
      this.didUpdate();
    }
    if (this.exportProgress.abort) {
      this.exportProgress.abort();
    }
  }
  getCsvSeparator() {
    let csvSeparator = ",";
    if (localStorage.getItem("csvSeparator")) {
      csvSeparator = localStorage.getItem("csvSeparator");
    }
    switch (csvSeparator) {
      case ",":
        return "COMMA";
      case ";":
        return "SEMICOLON";
      case "|":
        return "PIPE";
      case "`":
        return "BACKQUOTE";
      case "^":
        return "CARET";
      case "\t":
        return "TAB";
    }
    return "COMMA";
  }
  getCsvLineEnding() {
    let csvLineEnding = "LF";
    if (localStorage.getItem("csvLineEnding")) {
      csvLineEnding = localStorage.getItem("csvLineEnding");
    }
    return csvLineEnding;
  }
  async createBulkQueryJob(query) {
    const jobBody = {
      operation: this.queryAll ? "queryAll" : "query",
      query,
      contentType: "CSV",
      lineEnding: this.getCsvLineEnding(),
      columnDelimiter: this.getCsvSeparator()
    };

    try {
      const job = await sfConn.rest(
        "/services/data/v" + apiVersion + "/jobs/query",
        {
          method: "POST",
          body: jobBody,
          withoutCache: true
        }
      );
      this.bulkJobId = job.id;
      this.bulkJobStatus = job.state;
      return job;
    } catch (error) {
      console.error("Error creating bulk query job:", error);
      throw error;
    }
  }

  async getBulkJobStatus(jobId) {
    try {
      const job = await sfConn.rest(
        "/services/data/v" + apiVersion + "/jobs/query/" + jobId,
        {
          method: "GET",
          withoutCache: true
        }
      );
      this.bulkJobStatus = job.state;
      return job;
    } catch (error) {
      console.error("Error getting bulk job status:", error);
      throw error;
    }
  }

  // Returns the CSV of all the result pages, as a list of parts (a single string could exceed the maximum string length on large jobs).
  // Bulk API 2.0 splits large results in pages: each response gives the locator of the next page in the Sforce-Locator header ("null" for the last one).
  async downloadBulkJobResults(jobId) {
    try {
      let parts = [];
      let locator = null;
      do {
        let getHeader = null;
        let page = await sfConn.rest(
          "/services/data/v" + apiVersion + "/jobs/query/" + jobId + "/results" + (locator ? "?locator=" + encodeURIComponent(locator) : ""),
          {
            method: "GET",
            withoutCache: true,
            responseType: "text",
            headers: {
              "Accept": "text/csv"
            },
            onResponseHeaders: get => { getHeader = get; }
          }
        );
        if (parts.length > 0) {
          //each page repeats the header line
          let headerEnd = page.indexOf("\n");
          page = headerEnd > -1 ? page.substring(headerEnd + 1) : "";
          //the previous page must end with a line break, or its last row is glued to the first row of this page
          let previous = parts[parts.length - 1];
          if (page && previous && !previous.endsWith("\n")) {
            parts.push(parts[0].includes("\r\n") ? "\r\n" : "\n");
          }
        }
        parts.push(page);
        locator = getHeader && getHeader("Sforce-Locator");
        if (locator && locator != "null") {
          this.exportStatus = `Downloading results... page ${parts.length + 1}`;
          this.didUpdate();
        }
      } while (locator && locator != "null");
      return parts;
    } catch (error) {
      console.error("Error downloading bulk job results:", error);
      throw error;
    }
  }

  startBulkJobPolling(jobId) {
    // Clear any existing polling
    if (this.bulkPollInterval) {
      clearInterval(this.bulkPollInterval);
    }

    // Poll every 10 seconds
    let pollInterval = this.bulkPollInterval = setInterval(async () => {
      try {
        const job = await this.getBulkJobStatus(jobId);
        if (this.bulkPollInterval !== pollInterval) {
          return; // stopped (or another job started) while the status was requested
        }
        this.bulkJobStatus = job.state;

        if (job.state === "JobComplete") {
          clearInterval(this.bulkPollInterval);
          this.bulkPollInterval = null;
          this.isWorking = false;
          this.exportStatus = `Bulk Query completed. ${job.numberRecordsProcessed || 0} records processed.`;
          this.exportError = null;
          this.didUpdate();
        } else if (job.state === "Failed" || job.state === "Aborted") {
          clearInterval(this.bulkPollInterval);
          this.bulkPollInterval = null;
          this.isWorking = false;
          this.exportStatus = "Error";
          this.exportError = `Bulk Query ${job.state.toLowerCase()}. ${job.errorMessage || "Unknown error"}`;
          this.didUpdate();
        } else {
          // Still processing
          this.exportStatus = `Bulk Query ${job.state}... ${job.numberRecordsProcessed || 0} records processed.`;
          this.didUpdate();
        }
      } catch (error) {
        clearInterval(this.bulkPollInterval);
        this.bulkPollInterval = null;
        this.isWorking = false;
        this.exportStatus = "Error";
        this.exportError = error.message || "Error polling bulk job status";
        this.didUpdate();
      }
    }, 10000); // 10 seconds
  }

  async downloadBulkResults() {
    if (!this.bulkJobId) {
      this.exportError = "No bulk job ID available";
      this.didUpdate();
      return;
    }

    try {
      this.isWorking = true;
      this.exportStatus = "Downloading results...";
      this.exportError = null;
      this.didUpdate();

      const csvParts = await this.downloadBulkJobResults(this.bulkJobId);

      // Create download link
      const date = new Date();
      const timestamp = date.toISOString().replace(/[^0-9]/g, "");
      const downloadLink = document.createElement("a");
      downloadLink.download = `bulk-export${timestamp}.csv`;
      const BOM = "\uFEFF";
      const bb = new Blob([BOM, ...csvParts], {type: "text/csv;charset=utf-8"});
      downloadLink.href = window.URL.createObjectURL(bb);
      downloadLink.click();

      this.isWorking = false;
      this.exportStatus = "Download completed.";
      this.didUpdate();
    } catch (error) {
      this.isWorking = false;
      this.exportStatus = "Error";
      this.exportError = error.message || "Error downloading bulk results";
      this.didUpdate();
    }
  }
  callRest(query, queryMethod = this.getQueryMethod()){
    if (this.isGraphMode()){
      return sfConn.rest("/services/data/v" + apiVersion + "/" + queryMethod, {method: "POST", body: {"query": "query Objects " + query}, progressHandler: this.exportProgress});
    } else {
      return sfConn.rest("/services/data/v" + apiVersion + "/" + queryMethod + "/?q=" + encodeURIComponent(query), {progressHandler: this.exportProgress});
    }
  }
  doQueryPlan(){
    let vm = this; // eslint-disable-line consistent-this
    let exportedData = new RecordTable(st => { vm.exportStatus = st; }, vm);
    //comments are removed as for an export
    let query = this.cleanupQuery(vm.editor.value, vm);
    vm.spinFor(sfConn.rest("/services/data/v" + apiVersion + "/query/?explain=" + encodeURIComponent(query)).then(async res => {
      await exportedData.addToTable(res.plans);
      vm.isWorking = false;
      vm.exportError = null;
      vm.exportStatus = "";
      vm.performancePoints = [];
      vm.exportedData = exportedData;
      vm.updatedExportedData();
      vm.didUpdate();
    }, (err) => {
      console.error(err);
      vm.isWorking = false;
      vm.exportStatus = "Error";
      vm.exportError = "UNEXPECTED EXCEPTION:" + err;
      vm.exportedData = null;
      vm.didUpdate();
    }));
    vm.autocompleteResults = {
      sobjectName: "",
      title: "Query Plan Tool:",
      results: [{value: "Developer Console Query Plan Tool FAQ", title: "Developer Console Query Plan Tool FAQ", rank: 1, autocompleteType: "fieldName", dataType: "", link: "https://help.salesforce.com/s/articleView?id=000386864&type=1"},
        {value: "Get Feedback on Query Performance", title: "Get Feedback on Query Performance", suffix: " ", rank: 1, autocompleteType: "fieldName", dataType: "", link: "https://developer.salesforce.com/docs/atlas.en-us.api_rest.meta/api_rest/dome_query_explain.htm"},
      ]
    };
  }
  recalculateSize() {
    // Investigate if we can use the IntersectionObserver API here instead, once it is available.
    this.tableModel.viewportChange();
  }
  //TODO query: this.editor.value, name: this.queryName, useToolingApi: this.queryTooling
  getHistory() {
    let historyMap = new Map();
    this.queryHistory.list.forEach((q, index) => {
      const query = q.query ?? q.value;
      historyMap.set(query, {value: query, label: query.substring(0, 300), favorite: false, useToolingApi: q.useToolingApi, apiType: q.apiType || (q.useToolingApi ? "tooling" : "query"), tags: q.tags || [], position: index, type: "history"});
    });
    this.savedHistory.list.forEach((q, index) => {
      let delimiter = ":";
      let itm;
      if (q.name){
        itm = {value: q.query, label: q.name, name: q.name, favorite: true, useToolingApi: q.useToolingApi, apiType: q.apiType || (q.useToolingApi ? "tooling" : "query"), tags: q.tags || [], position: index, type: "saved"};
      } else if (q.query.includes(delimiter)){
        itm = {label: q.query.split(delimiter)[0], favorite: true, useToolingApi: q.useToolingApi, apiType: q.apiType || (q.useToolingApi ? "tooling" : "query"), tags: q.tags || [], position: index, type: "saved"};
        itm.name = itm.label;
        itm.value = q.query.substring(itm.label.length + 1);
      } else {
        itm = {value: q.query, label: q.query, favorite: true, useToolingApi: q.useToolingApi, apiType: q.apiType || (q.useToolingApi ? "tooling" : "query"), tags: q.tags || [], position: index, type: "saved"};
      }
      historyMap.set(itm.value, itm);
    });
    this.queryTemplates.forEach((q, index) => historyMap.set(q, {value: q, label: q, favorite: true, useToolingApi: false, apiType: "query", position: index, type: "template"}));
    return Array.from(historyMap.values());
  }
  deleteHistoryItem(history) {
    let itm = this.savedHistory.list.find(item => (item.useToolingApi == history.useToolingApi && ((item.query == history.value && item.name && item.name == history.label) || (item.query == history.label + ":" + history.value) || (item.query == history.value && item.query == history.label))));
    if (itm) {
      this.savedHistory.remove(itm);
      return;
    }
    const templateIndex = this.queryTemplates.indexOf(history.value);
    if (templateIndex > -1) {
      this.queryTemplates.splice(templateIndex, 1);
      localStorage.setItem("queryTemplates", JSON.stringify(this.queryTemplates));
      return;
    }
    itm = this.queryHistory.list.find((item => (item.query == history.value) && (item.useToolingApi == history.useToolingApi)));
    if (itm) {
      this.queryHistory.remove(itm);
      return;
    }
  }
  // The suggestions of the HistoryBox are display objects (value, label, position, type...):
  // store the entry with the shape read by getHistory ({query, name, useToolingApi, apiType, tags})
  toStoredQuery(history, stored) {
    let entry = Object.assign({}, stored, {query: history.value, useToolingApi: history.useToolingApi, apiType: history.apiType, tags: history.tags || []});
    if (history.type === "saved" && history.name) {
      entry.name = history.name;
    } else {
      delete entry.name;
    }
    for (let displayKey of ["value", "label", "favorite", "position", "type"]) {
      delete entry[displayKey];
    }
    return entry;
  }
  updateHistoryItem(history) {
    // Use position and type from history object to find and update the item
    if (history.type === "saved") {
      this.savedHistory.update(history.position, this.toStoredQuery(history, this.savedHistory.list[history.position]));
    } else if (history.type === "template") {
      this.queryTemplates[history.position] = history.value;
      localStorage.setItem("queryTemplates", JSON.stringify(this.queryTemplates));
    } else if (history.type === "history") {
      this.queryHistory.update(history.position, this.toStoredQuery(history, this.queryHistory.list[history.position]));
    } else {
      console.error("Invalid history type:", history.type);
    }
  }
}

let h = React.createElement;

class App extends React.Component {
  constructor(props) {
    super(props);
    this.onQueryAllChange = this.onQueryAllChange.bind(this);
    this.onApiTypeChange = this.onApiTypeChange.bind(this);
    this.onSelectQuery = this.onSelectQuery.bind(this);
    this.onClearHistory = this.onClearHistory.bind(this);
    this.onClearSavedHistory = this.onClearSavedHistory.bind(this);
    this.onAddToHistory = this.onAddToHistory.bind(this);
    this.onToggleHelp = this.onToggleHelp.bind(this);
    this.onToggleExpand = this.onToggleExpand.bind(this);
    this.onToggleSavedOptions = this.onToggleSavedOptions.bind(this);
    this.onExport = this.onExport.bind(this);
    this.onFormatQuery = this.onFormatQuery.bind(this);
    this.onCopyQuery = this.onCopyQuery.bind(this);
    this.onQueryPlan = this.onQueryPlan.bind(this);
    this.onCopyAsExcel = this.onCopyAsExcel.bind(this);
    this.onCopyAsCsv = this.onCopyAsCsv.bind(this);
    this.onDownloadCsv = this.onDownloadCsv.bind(this);
    this.onCopyAsJson = this.onCopyAsJson.bind(this);
    this.onDeleteRecords = this.onDeleteRecords.bind(this);
    this.onTransferRecords = this.onTransferRecords.bind(this);
    this.onDownloadBulkResults = this.onDownloadBulkResults.bind(this);
    this.onResultsFilterInput = this.onResultsFilterInput.bind(this);
    this.onSetQueryName = this.onSetQueryName.bind(this);
    this.onStopExport = this.onStopExport.bind(this);
    this.onClick = this.onClick.bind(this);
    this.onSaveAll = this.onSaveAll.bind(this);
    this.onToggleVariable = this.onToggleVariable.bind(this);
    this.onDataPaste = this.onDataPaste.bind(this);
    this.onBatchSizeChange = this.onBatchSizeChange.bind(this);
    this.onUpdateHistoryItem = this.onUpdateHistoryItem.bind(this);
    this.onDeleteHistoryItem = this.onDeleteHistoryItem.bind(this);
    this.onSearchFocus = this.onSearchFocus.bind(this);
    this.onSearchBlur = this.onSearchBlur.bind(this);
    this.onSearchSelectField = this.onSearchSelectField.bind(this);
    this.onSearchSelectOperator = this.onSearchSelectOperator.bind(this);
    this.getSearchFields = this.getSearchFields.bind(this);
    this.onClickSuggestion = this.onClickSuggestion.bind(this);
    this.onGenerateWithAI = this.onGenerateWithAI.bind(this);
    this.onAIDescriptionChange = this.onAIDescriptionChange.bind(this);
    this.onAIDescriptionKeyDown = this.onAIDescriptionKeyDown.bind(this);
    this.onCloseAIModal = this.onCloseAIModal.bind(this);
    this.state = {
      showAIModal: false,
      aiDescription: ""
    };
  }
  onSaveAll() {
    let {model} = this.props;
    if (model && model.tableModel) {
      model.tableModel.doSaveAll();
    }
  }
  onClick(){
    let {model} = this.props;
    if (model && model.tableModel) {
      model.tableModel.onClick();
    }
  }
  onQueryAllChange(e) {
    let {model} = this.props;
    model.queryAll = e.target.checked;
    model.didUpdate();
  }
  onApiTypeChange(e) {
    let {model} = this.props;
    model.apiType = e.target.value;
    model.queryTooling = (model.apiType === "tooling");
    model.editorAutocompleteHandler();
    model.didUpdate();
  }
  onSelectQuery(input) {
    let {model} = this.props;
    model.selectQuery(input);
    model.didUpdate();
  }
  onClearHistory(e) {
    e.preventDefault();
    let r = confirm("Are you sure you want to clear the query history?");
    if (r == true) {
      let {model} = this.props;
      model.clearHistory();
      model.didUpdate();
    }
  }
  onClearSavedHistory(e) {
    e.preventDefault();
    let r = confirm("Are you sure you want to remove all saved queries?");
    let {model} = this.props;
    if (r == true) {
      model.clearSavedHistory();
    }
    model.toggleSavedOptions();
    model.didUpdate();
  }
  onAddToHistory(e) {
    e.preventDefault();
    let {model} = this.props;
    model.addToHistory();
    model.didUpdate();
  }
  onToggleHelp(e) {
    e.preventDefault();
    let {model} = this.props;
    model.toggleHelp();
    model.didUpdate();
  }
  onToggleExpand(e) {
    e.preventDefault();
    let {model} = this.props;
    model.toggleExpand();
    model.didUpdate();
  }
  onToggleSavedOptions(e) {
    e.preventDefault();
    let {model} = this.props;
    model.toggleSavedOptions();
    model.didUpdate();
  }
  onExport() {
    let {model} = this.props;
    model.doExport();
    model.didUpdate();
  }
  onCopyQuery() {
    let {model} = this.props;
    let url = new URL(window.location.href);
    let searchParams = url.searchParams;
    searchParams.set("query", model.editor.value);
    url.search = searchParams.toString();
    navigator.clipboard.writeText(url.toString());
    navigator.clipboard.writeText(url.toString());
    model.didUpdate();
  }
  onFormatQuery() {
    let {model} = this.props;
    //the formatter only knows SOQL/SOSL keywords
    if (model.isGraphMode()) {
      return;
    }
    model.editor.value = model.formatQuery(model.editor.value);
    model.editHistory.record();
    model.didUpdate();
  }
  onQueryPlan(){
    let {model} = this.props;
    model.doQueryPlan();
    model.didUpdate();
  }
  onCopyAsExcel() {
    let {model} = this.props;
    model.copyAsExcel();
    model.didUpdate();
  }
  onCopyAsCsv() {
    let {model} = this.props;
    model.copyAsCsv();
    model.didUpdate();
  }
  onDownloadCsv() {
    let {model} = this.props;
    model.downloadCsv();
    model.didUpdate();
  }
  onCopyAsJson() {
    let {model} = this.props;
    model.copyAsJson();
    model.didUpdate();
  }
  onDeleteRecords(e) {
    let {model} = this.props;
    model.deleteRecords(e);
    model.didUpdate();
  }
  onTransferRecords(e) {
    let {model} = this.props;
    model.transferRecords(e);
  }
  onDownloadBulkResults() {
    let {model} = this.props;
    model.downloadBulkResults();
    model.didUpdate();
  }
  onResultsFilterInput(e) {
    let {model} = this.props;
    model.setResultsFilter(e.target.value);
    model.didUpdate();
  }
  onSetQueryName(e) {
    let {model} = this.props;
    model.setQueryName(e.target.value);
    model.didUpdate();
  }
  onStopExport() {
    let {model} = this.props;
    model.stopExport();
    model.didUpdate();
  }
  onToggleVariable() {
    let {model} = this.props;
    model.toggleVariable();
    model.didUpdate();
  }
  onDataPaste(e) {
    let {model} = this.props;
    let text = e.clipboardData.getData("text/plain");
    model.setVariableData(text);
    model.didUpdate();
  }
  onBatchSizeChange(e){
    let {model} = this.props;
    model.batchSize = new Number(e.target.value);
    model.didUpdate();
  }
  onUpdateHistoryItem(suggestion) {
    let {model} = this.props;
    model.updateHistoryItem(suggestion);
  }
  onDeleteHistoryItem(suggestion) {
    let {model} = this.props;
    model.deleteHistoryItem(suggestion);
  }
  onSearchFocus() {
    let {model} = this.props;
    model.searchHasFocus = true;
    model.didUpdate();
  }
  onSearchBlur(e) {
    if (e.currentTarget.parentElement.contains(e.relatedTarget)) {
      return;
    }
    let {model} = this.props;
    model.searchHasFocus = false;
    model.didUpdate();
  }
  onSearchSelectField(e) {
    let {model} = this.props;
    model.resultsFilterField = e.target.value;
    model.resultsFilterOperator = "contains";
    model.setResultsFilter(model.resultsFilter);
    model.didUpdate();
  }
  onSearchSelectOperator(e) {
    let {model} = this.props;
    model.resultsFilterOperator = e.target.value;
    model.setResultsFilter(model.resultsFilter);
    model.didUpdate();
  }
  onClickSuggestion(e, r, ri) {
    let {model} = this.props;
    console.log("onClickSuggestion", r, ri);
    e.preventDefault();
    model.autocompleteClick(r, ri);
    model.didUpdate();
  }
  onGenerateWithAI() {
    this.setState({showAIModal: true, aiDescription: ""});
  }
  onAIDescriptionChange(e) {
    this.setState({aiDescription: e.target.value});
  }
  onAIDescriptionKeyDown(e) {
    if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      this.handleAIGenerate();
    } else if (e.key === "Escape") {
      this.onCloseAIModal();
    }
  }
  onCloseAIModal() {
    this.setState({showAIModal: false, aiDescription: ""});
    let {model} = this.props;
    model.aiError = null;
    model.didUpdate();
  }
  async handleAIGenerate() {
    let {model} = this.props;
    if (!this.state.aiDescription || this.state.aiDescription.trim() === "") {
      return;
    }
    await model.generateSOQLWithAI(this.state.aiDescription);
    if (!model.aiError) {
      this.setState({showAIModal: false, aiDescription: ""});
    }
  }
  getSearchFields() {
    let {model} = this.props;
    let fields = (model.exportedData ? model.exportedData.header.slice(1) : []).map(h => ({label: h, value: h}));
    fields.unshift({label: "(All Fields)", value: ""});
    return fields;
  }
  componentDidMount() {
    let {model} = this.props;
    model.autocompleteResultBox = this.refs.autocompleteResultBox;

    addEventListener("keydown", e => {
      //defaultPrevented: the key was handled by a field of the page, e.g. Ctrl+Enter in the AI modal
      if (((e.ctrlKey && e.key == "Enter") || e.key == "F5") && !e.defaultPrevented) {
        e.preventDefault();
        if (model.isWorking) {
          return; // the running export has to be stopped first
        }
        model.doExport();
        model.didUpdate();
      }
    });

  }
  componentDidUpdate() {
    let {model} = this.props;
    model.recalculateSize();
  }
  render() {
    let {model} = this.props;

    let suggestionHelper = "";
    let resultFilterValue = model.resultsFilter;
    if (!model.searchHasFocus && model.resultsFilterField) {
      resultFilterValue = model.resultsFilterField + " " + (model.resultsFilterOperator ?? "") + " " + model.resultsFilter;
    }
    if (model.displaySuggestion) {
      if (model.autocompleteResults.isField && model.activeSuggestion == -1) {
        suggestionHelper = " Press Ctrl+Space to insert all fields | Esc to hide suggestions";
      } else if (model.autocompleteResults.isFieldValue && model.activeSuggestion == -1) {
        suggestionHelper = " Press Ctrl+Space to display values used | Esc to hide suggestions";
      } else {
        suggestionHelper = " Press Esc to hide suggestions";
      }
    } else {
      suggestionHelper = " Press Ctrl+Space to display suggestions";
    }
    let historyList = model.getHistory();
    let keywordColor = new Map([["select", "blue"], ["from", "blue"], ["where", "blue"], ["group", "blue"], ["by", "blue"], ["excludes", "blue"], ["includes", "blue"],
      ["order", "blue"], ["limit", "blue"], ["and", "blue"], ["or", "blue"], ["not", "blue"], ["like", "blue"], ["in", "blue"],
      ["offset", "blue"], ["typeof", "blue"], ["when", "blue"], ["then", "blue"], ["else", "blue"], ["end", "blue"], ["using", "blue"],
      ["scope", "blue"], ["with", "blue"], ["data", "blue"], ["category", "blue"], ["rollup", "blue"], ["cube", "blue"], ["having", "blue"]]);
    let keywordColorSosl = new Map([["find", "blue"], ["in", "blue"], ["all", "blue"], ["fields", "blue"], ["name", "blue"],
      ["email", "blue"], ["phone", "blue"], ["sidebar", "blue"], ["returning", "blue"], ["where", "blue"], ["order", "blue"],
      ["by", "blue"], ["limit", "blue"], ["offset", "blue"], ["with", "blue"], ["division", "blue"], ["data", "blue"],
      ["category", "blue"], ["at", "blue"], ["above", "blue"], ["below", "blue"], ["abov_or_below", "blue"], ["and", "blue"],
      ["or", "blue"], ["not", "blue"], ["like", "blue"], ["highlight", "blue"], ["snippet", "blue"], ["network", "blue"],
      ["metadata", "blue"], ["having", "blue"]]);
    let keywordColorGraphql = new Map([["uiapi", "blue"], ["query", "blue"], ["aggregate", "blue"], ["edges", "blue"],
      ["node", "blue"], ["totalCount", "blue"], ["value", "blue"], ["label", "blue"], ["displayValue", "blue"],
      ["avg", "blue"], ["sum", "blue"], ["min", "blue"], ["max", "blue"], ["count", "blue"],
      ["where", "blue"], ["orderBy", "blue"], ["first", "blue"], ["after", "blue"],
      ["eq", "blue"], ["ne", "blue"], ["gt", "blue"], ["lt", "blue"], ["gte", "blue"], ["lte", "blue"], ["like", "blue"], ["in", "blue"], ["nin", "blue"],
      ["order", "blue"], ["nulls", "blue"], ["ASC", "blue"], ["DESC", "blue"], ["FIRST", "blue"], ["LAST", "blue"]]);
    const perf = model.perfStatus();
    return h("div", {onClick: this.onClick},
      h(PageHeader, {sfHost: model.sfHost, title: "Data Export", spinning: model.spinnerCount != 0, options: 3, help: {title: "Export Help", onClick: this.onToggleHelp}}),
      h("div", {className: "area"},
        h("div", {className: "area-header"},
        ),
        h("div", {className: "query-controls"},
          h("h1", {}, "Export Query"),
          h(HistoryBox, {title: "History", didUpdate: model.didUpdate.bind(model), suggestions: historyList.filter(h => !h.favorite), onSelect: this.onSelectQuery, onUpdate: this.onUpdateHistoryItem, onDelete: this.onDeleteHistoryItem}),
          h(HistoryBox, {title: "Favorite", didUpdate: model.didUpdate.bind(model), suggestions: historyList.filter(h => h.favorite), onSelect: this.onSelectQuery, onUpdate: this.onUpdateHistoryItem, onDelete: this.onDeleteHistoryItem}),
          h("div", {className: "button-group"},
            h("input", {placeholder: "Query Label", type: "save", className: "text-control save-control", value: model.queryName, onInput: this.onSetQueryName}),
            h("button", {onClick: this.onAddToHistory, title: "Add query to saved history"}, "Save Query")
          ),
          h("div", {className: "query-options"},
            h("label", {},
              h("input", {type: "checkbox", className: "checkbox-control", checked: model.queryAll, onChange: this.onQueryAllChange, disabled: model.apiType === "tooling"}),
              " ",
              h("span", {}, "Add deleted records?")
            ),
            h("label", {title: "Query API: Query (standard), Tooling (metadata), Bulk (large datasets - download only)"},
              h("span", {}, "API Type: "),
              h("select", {className: "select-control", value: model.apiType, onChange: this.onApiTypeChange},
                h("option", {value: "query"}, "Query"),
                h("option", {value: "tooling"}, "Tooling"),
                h("option", {value: "bulk"}, "Bulk")
              )
            ),
          ),
        ),
        h(Editor, {
          model,
          keywordColor: model.isSearchMode() ? keywordColorSosl : model.isGraphMode() ? keywordColorGraphql : keywordColor,
          keywordCaseSensitive: model.isGraphMode(),
          stringDelimiter: model.isGraphMode() ? "\"" : "'",
          enableComments: !model.isGraphMode()
        }),
        h("div", {className: "autocomplete-box" + (model.expandAutocomplete ? " expanded" : "")},
          h("div", {className: "autocomplete-header"},
            h("span", {}, model.autocompleteResults.title + suggestionHelper),
            h("div", {className: "flex-right"},
              h("button", {tabIndex: 1, disabled: model.isWorking, onClick: this.onExport, title: "Ctrl+Enter / F5", className: "highlighted"}, "Run Export"),
              h("button", {tabIndex: 2, onClick: this.onFormatQuery, title: "Format query"}, "Format Query"),
              h("button", {tabIndex: 3, onClick: this.onCopyQuery, title: "Copy query url", className: "copy-id"}, "Export Query"),
              h("button", {tabIndex: 4, onClick: this.onQueryPlan, title: "Run Query Plan"}, "Query Plan"),
              h("button", {tabIndex: 6, onClick: this.onGenerateWithAI, title: "Generate SOQL Query with AI", className: "ai-generate-btn"}, "🤖 Generate with AI"),
              h("a", {tabIndex: 5, className: "button", hidden: !model.autocompleteResults.sobjectName, href: model.showDescribeUrl(), target: "_blank", title: "Show field info for the " + model.autocompleteResults.sobjectName + " object"}, model.autocompleteResults.sobjectName + " Field Info"),
              h("button", {className: "variable-btn " + (model.showVariable ? "toggle expand" : "toggle contract"), id: "variable-btn", title: "Use list parameter in query", onClick: this.onToggleVariable},
                h("div", {className: "icon"}),
                h("div", {className: "button-toggle-icon"})
              )
            ),
          ),
          h("div", {ref: "autocompleteResultBox", className: "autocomplete-results autocomplete-results-over", hidden: !model.displaySuggestion, style: {top: model.suggestionTop + "px", left: model.suggestionLeft + "px"}},
            model.autocompleteResults.results.map((r, ri) =>
              h("div", {tabIndex: 0, title: r.title, className: "autocomplete-result " + r.autocompleteType + " " + r.dataType + (ri == model.activeSuggestion ? " active" : ""), key: r.value, onMouseDown: e => this.onClickSuggestion(e, r, ri)}, h("div", {className: "autocomplete-icon"}), r.value)
            )
          ),
        ),
        h("div", {hidden: !model.showHelp, className: "help-text"},
          h("h3", {}, "Export Help"),
          h("p", {}, "Use for quick one-off data exports. Enter a ", h("a", {href: "http://www.salesforce.com/us/developer/docs/soql_sosl/", target: "_blank"}, "SOQL or SOSL query"), " in the box above and press Export."),
          h("p", {}, "Press Ctrl+Space to insert all field name autosuggestions or to load suggestions for field values."),
          h("p", {}, "Press Ctrl+Enter or F5 to execute the export."),
          h("p", {}, "Supports the full SOQL/SOSL language and graphql. The columns in the CSV output depend on the returned data. Using subqueries may cause the output to grow rapidly. Bulk API is not supported. Large data volumes may freeze or crash your browser.")
        ),
        h("div", {hidden: !model.showVariable, className: "variable-block"},
          h("h3", {}, "Batch Parameters"),
          h("p", {}, "Paste parameter data of SOQL then use it with $1 in SOQL query. [...WHERE Id IN ($1)]"),
          h("span", {className: "conf-label"}, "Batch size"),
          h("input", {type: "number", value: model.batchSize, onChange: this.onBatchSizeChange, className: (model.batchSizeError() ? "confError" : "") + " batch-size"}),
          h("textarea", {id: "data", value: "Paste 1 variable by line here.\nDo not forget quote \"'\" around text field.", onPaste: this.onDataPaste, className: model.dataError ? "confError" : "", readOnly: true, rows: 1}),
          h("div", {className: "conf-error", hidden: !model.variableDataError}, model.variableDataError),
          model.variableData.length > 0 ? model.variableData.slice(0, 4).concat(["..."]).map(c => h("div", {}, c)) : ""
        ),
      ),
      h("div", {className: "area", id: "result-area"},
        h("div", {className: "result-bar"},
          h("h1", {}, "Export Result"),
          h("div", {className: "button-group"},
            h("button", {disabled: !model.canCopy(), onClick: this.onCopyAsExcel, title: "Copy exported data to clipboard for pasting into Excel or similar"}, "Copy (Excel format)"),
            h("button", {disabled: !model.canCopy(), onClick: this.onCopyAsCsv, title: "Copy exported data to clipboard for saving as a CSV file"}, "Copy (CSV)"),
            h("button", {disabled: !model.canCopy(), onClick: this.onCopyAsJson, title: "Copy raw API output to clipboard"}, "Copy (JSON)"),
            h("button", {disabled: !model.canCopy(), onClick: this.onDownloadCsv, title: "Download csv file"},
              h("svg", {className: "download-icon"},
                h("use", {xlinkHref: "symbols.svg#download"})
              )
            ),
            h("button", {disabled: !model.canDelete(), onClick: this.onDeleteRecords, title: "Open the 'Data Import' page with preloaded records to delete (< 20k records). 'Id' field needs to be queried", className: "delete-btn"}, "Delete Records"),
            h("button", {disabled: !model.canTransfer(), onClick: this.onTransferRecords, title: "Open the 'Data Transfer' page to copy the records of this query to a sandbox, with the related objects of its subqueries checked"}, "Send to Sandbox"),
            model.tableModel.editedRows.values().some(r => r.values().some(cell => (cell.dataEditValue != null))) ? h("button", {onClick: this.onSaveAll, title: "Save all edited records", className: "highlighted"}, "Save all") : null
          ),
          h("div", {className: "result-filter-box flex-right", title: model.resultsFilterField ? resultFilterValue : ""},
            model.searchHasFocus && model.exportedData && model.exportedData.header.length ? h("div", {},
              h("select", {className: "select-control", title: "Fields", value: model.resultsFilterField, onChange: this.onSearchSelectField, onBlur: this.onSearchBlur},
                this.getSearchFields().map(f =>
                  h("option", {key: f.value, value: f.value}, f.label)
                )
              ),
              h("select", {className: "select-control", onChange: this.onSearchSelectOperator, hidden: !model.resultsFilterField, value: model.resultsFilterOperator, onBlur: this.onSearchBlur},
                h("option", {value: "contains"}, "Contains"),
                h("option", {value: "="}, "Equal"),
                h("option", {value: "!="}, "Not equal"),
                h("option", {value: "startsWith"}, "Starts With"),
                h("option", {value: "endsWith"}, "Ends With"),
                h("option", {value: "notContains"}, "Does Not Contain"),
                // h("option", {value: ">"}, ">"),
                // h("option", {value: "<"}, "<")
              )
            ) : null,
            h("input", {placeholder: "Filter Results", type: "search", className: "text-control search-control", value: resultFilterValue, onInput: this.onResultsFilterInput, onFocus: this.onSearchFocus, onBlur: this.onSearchBlur})
          ),
          h("span", {className: "result-status flex-right"},
            h("span", {}, model.exportStatus),
            perf && h("span", {className: "result-info", title: perf.batchStats}, perf.text),
          ),
          h("button", {className: "cancel-btn", disabled: !model.isWorking, onClick: this.onStopExport}, "Stop"),
        ),
        h("textarea", {className: "result-text", readOnly: true, value: model.exportError || "", hidden: model.exportError == null}),
        model.apiType === "bulk" && model.bulkJobId ? h("div", {className: "bulk-status"},
          h("div", {className: "bulk-info"},
            h("p", {}, "Bulk Query Job ID: " + model.bulkJobId),
            h("p", {}, "Status: " + (model.bulkJobStatus || "Unknown")),
            h("button", {
              disabled: model.bulkJobStatus !== "JobComplete" || model.isWorking,
              onClick: this.onDownloadBulkResults,
              className: "highlighted"
            }, "Download Results")
          )
        ) : null,
        h(ScrollTable, {model: model.tableModel, hidden: model.exportError != null || model.apiType === "bulk"})
      ),
      // Modal pour génération IA
      this.state.showAIModal ? h("div", {className: "ai-modal-overlay", onClick: this.onCloseAIModal},
        h("div", {className: "ai-modal area", onClick: e => e.stopPropagation()},
          h("div", {className: "ai-modal-header"},
            h("h2", {}, "Generate SOQL Query with AI"),
            h("button", {className: "ai-modal-close", onClick: this.onCloseAIModal, title: "Close"}, "×")
          ),
          h("div", {className: "ai-modal-body"},
            h("p", {className: "ai-modal-description"},
              "Describe in natural language what you want to query. For example: ",
              h("em", {}, "\"All accounts created this month with their name and industry\"")
            ),
            h("textarea", {
              className: "ai-modal-input slds-textarea",
              placeholder: "Ex: All accounts created this month with their name and industry",
              value: this.state.aiDescription,
              onChange: this.onAIDescriptionChange,
              onKeyDown: this.onAIDescriptionKeyDown,
              rows: 4,
              autoFocus: true
            }),
            model.aiError ? h("div", {className: "ai-modal-error conf-error"}, model.aiError) : null,
            h("div", {className: "ai-modal-footer"},
              h("button", {
                className: "ai-modal-cancel cancel-btn",
                onClick: this.onCloseAIModal
              }, "Cancel"),
              h("button", {
                className: "highlighted",
                disabled: !this.state.aiDescription.trim() || model.aiGenerating,
                onClick: () => this.handleAIGenerate()
              }, model.aiGenerating ? "Generating..." : "Generate")
            ),
            h("p", {className: "ai-modal-hint"}, "Tip: Press Ctrl+Enter to generate quickly")
          )
        )
      ) : null
    );
  }
}

{
  let args = new URLSearchParams(location.search);
  let sfHost = args.get("host");
  //oauth2 server flow with state parameter (trusted only with an authorization code, as in sfConn.getSession)
  if (!sfHost && args.has("code") && args.has("state")) {
    sfHost = decodeURIComponent(args.get("state"));
  }
  sfConn.getSession(sfHost).catch(error => {
    //without a session the page cannot be built: show why instead of a blank page
    console.error(error);
    let message = document.createElement("p");
    message.textContent = "Cannot connect to Salesforce: " + (error && error.message ? error.message : error);
    document.getElementById("root").appendChild(message);
    throw error;
  }).then(() => {
    let root = document.getElementById("root");
    let model = new Model({sfHost, args});
    model.reactCallback = cb => {
      ReactDOM.render(h(App, {model}), root, cb);
    };
    ReactDOM.render(h(App, {model}), root);

    if (parent && parent.isUnitTest) { // for unit tests
      parent.insextTestLoaded({model, sfConn});
    }
    initButton(sfHost, true);
  });

}

// Converts a GraphQL UI API node to a record as returned by the REST query API:
// a field {value: x} becomes x, a child relationship {edges: [{node}]} becomes {records: [...]} (shown like a subquery),
// a parent relationship or an aggregate ({count: {value: 5}}) stays an object, shown as Field.subfield columns
function graphqlNodeToRecord(node) {
  let record = {};
  for (const prop in node || {}) {
    let value = node[prop];
    if (value == null || typeof value != "object") {
      record[prop] = value;
    } else if ("value" in value) {
      record[prop] = value.value;
    } else if (Array.isArray(value.edges)) {
      record[prop] = {records: value.edges.map(edge => graphqlNodeToRecord(edge.node))};
    } else {
      record[prop] = graphqlNodeToRecord(value);
    }
  }
  return record;
}

function getLinkTarget(e) {
  if (localStorage.getItem("openLinksInNewTab") == "true" || (e?.ctrlKey || e?.metaKey)) {
    return "_blank";
  } else {
    return "_top";
  }
}

function getSeparator() {
  let separator = ",";
  if (localStorage.getItem("csvSeparator")) {
    separator = localStorage.getItem("csvSeparator");
  }
  return separator;
}
