/* global React ReactDOM */
import {sfConn, apiVersion} from "./inspector.js";
import {SfHomeLink} from "./page-header.js";
/* global initButton */
import {DescribeInfo, copyToClipboard} from "./data-load.js";
import {Editor, EditHistory} from "./editor.js";
import {tokenize, analyzeFormula} from "./formula-parser.js";
import {formatFormula} from "./formula-formatter.js";
import {FORMULA_FUNCTIONS, FORMULA_OPERATORS, FORMULA_LITERALS} from "./formula-functions.js";
import {AIAssistant} from "./ai-assistant.js";

const SPINNER_GIF = "data:image/gif;base64,R0lGODlhIAAgAPUmANnZ2fX19efn5+/v7/Ly8vPz8/j4+Orq6vz8/Pr6+uzs7OPj4/f39/+0r/8gENvb2/9NQM/Pz/+ln/Hx8fDw8P/Dv/n5+f/Sz//w7+Dg4N/f39bW1v+If/9rYP96cP8+MP/h3+Li4v8RAOXl5f39/czMzNHR0fVhVt+GgN7e3u3t7fzAvPLU0ufY1wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACH/C05FVFNDQVBFMi4wAwEAAAAh+QQFCAAmACwAAAAAIAAgAAAG/0CTcEhMEBSjpGgJ4VyI0OgwcEhaR8us6CORShHIq1WrhYC8Q4ZAfCVrHQ10gC12k7tRBr1u18aJCGt7Y31ZDmdDYYNKhVkQU4sCFAwGFQ0eDo14VXsDJFEYHYUfJgmDAWgmEoUXBJ2pQqJ2HIpXAp+wGJluEHsUsEMefXsMwEINw3QGxiYVfQDQ0dCoxgQl19jX0tIFzAPZ2dvRB8wh4NgL4gAPuKkIEeclAArqAALAGvElIwb1ABOpFOgrgSqDv1tREOTTt0FIAX/rDhQIQGBACHgDFQxJBxHawHBFHnQE8PFaBAtQHnYsWWKAlAkrP2r0UkBkvYERXKZKwFGcPhcAKI1NMLjt3IaZzIQYUNATG4AR1LwEAQAh+QQFCAAtACwAAAAAIAAgAAAG3MCWcEgstkZIBSFhbDqLyOjoEHhaodKoAnG9ZqUCxpPwLZtHq2YBkDq7R6dm4gFgv8vx5qJeb9+jeUYTfHwpTQYMFAKATxmEhU8kA3BPBo+EBFZpTwqXdQJdVnuXD6FWngAHpk+oBatOqFWvs10VIre4t7RFDbm5u0QevrjAQhgOwyIQxS0dySIcVipWLM8iF08mJRpcTijJH0ITRtolJREhA5lG374STuXm8iXeuctN8fPmT+0OIPj69Fn51qCJioACqT0ZEAHhvmIWADhkJkTBhoAUhwQYIfGhqSAAIfkEBQgAJgAsAAAAACAAIAAABshAk3BINCgWgCRxyWwKC5mkFOCsLhPIqdTKLTy0U251AtZyA9XydMRuu9mMtBrwro8ECHnZXldYpw8HBWhMdoROSQJWfAdcE1YBfCMJYlYDfASVVSQCdn6aThR8oE4Mo6RMBnwlrK2smahLrq4DsbKzrCG2RAC4JRF5uyYjviUawiYBxSWfThJcG8VVGB0iIlYKvk0VDR4O1tZ/s07g5eFOFhGtVebmVQOsVu3uTs3k8+DPtvgiDg3C+CCAQNbugz6C1iBwuGAlCAAh+QQFCAAtACwAAAAAIAAgAAAG28CWcEgstgDIhcJgbBYnTaQUkIE6r8bpdJHAeo9a6aNwVYXPaAChOSiZ0nBAqmmJlNzx8zx6v7/zUntGCn19Jk0BBQcPgVcbhYZYAnJXAZCFKlhrVyOXdxpfWACeEQihV54lIaeongOsTqmbsLReBiO4ubi1RQy6urxEFL+5wUIkAsQjCsYtA8ojs00sWCvQI11OKCIdGFcnygdX2yIiDh4NFU3gvwHa5fDx8uXsuMxN5PP68OwCpkb59gkEx2CawIPwVlxp4EBgMxAQ9jUTIuHDvIlDLnCIWA5WEAAh+QQFCAAmACwAAAAAIAAgAAAGyUCTcEgMjAClJHHJbAoVm6S05KwuLcip1ModRLRTblUB1nIn1fIUwG672YW0uvSuAx4JedleX1inESEDBE12cXIaCFV8GVwKVhN8AAZiVgJ8j5VVD3Z+mk4HfJ9OBaKjTAF8IqusqxWnTK2tDbBLsqwetUQQtyIOGLpCHL0iHcEmF8QiElYBXB/EVSQDIyNWEr1NBgwUAtXVVrytTt/l4E4gDqxV5uZVDatW7e5OzPLz3861+CMCDMH4FCgCaO6AvmMtqikgkKdKEAAh+QQFCAAtACwAAAAAIAAgAAAG28CWcEgstkpIwChgbDqLyGhpo3haodIowHK9ZqWRwZP1LZtLqmZDhDq7S6YmyCFiv8vxJqReb9+jeUYSfHwoTQQDIRGARhNCH4SFTwgacE8XkYQsVmlPHJl1HV1We5kOGKNPoCIeqaqgDa5OqxWytqMBALq7urdFBby8vkQHwbvDQw/GAAvILQLLAFVPK1YE0QAGTycjAyRPKcsZ2yPlAhQM2kbhwY5N3OXx5U7sus3v8vngug8J+PnyrIQr0GQFQH3WnjAQcHAeMgQKGjoTEuAAwIlDEhCIGM9VEAAh+QQFCAAmACwAAAAAIAAgAAAGx0CTcEi8cCCiJHHJbAoln6RU5KwuQcip1MptOLRTblUC1nIV1fK0xG672YO0WvSulyIWedleB1inDh4NFU12aHIdGFV8G1wSVgp8JQFiVhp8I5VVCBF2fppOIXygTgOjpEwEmCOsrSMGqEyurgyxS7OtFLZECrgjAiS7QgS+I3HCCcUjlFUTXAfFVgIAn04Bvk0BBQcP1NSQs07e499OCAKtVeTkVQysVuvs1lzx48629QAPBcL1CwnCTKzLwC+gQGoLFMCqEgQAIfkEBQgALQAsAAAAACAAIAAABtvAlnBILLZESAjnYmw6i8io6CN5WqHSKAR0vWaljsZz9S2bRawmY3Q6u0WoJkIwYr/L8aaiXm/fo3lGAXx8J00VDR4OgE8HhIVPGB1wTwmPhCtWaU8El3UDXVZ7lwIkoU+eIxSnqJ4MrE6pBrC0oQQluLm4tUUDurq8RCG/ucFCCBHEJQDGLRrKJSNWBFYq0CUBTykAAlYmyhvaAOMPBwXZRt+/Ck7b4+/jTuq4zE3u8O9P6hEW9vj43kqAMkLgH8BqTwo8MBjPWIIFDJsJmZDhX5MJtQwogNjwVBAAOw==";

const DEFAULT_FORMULA = "IF(ISBLANK(Name), \"N/A\", UPPER(Name))";

// Keys that must never trigger a suggestion search/display on their own — see editorAutocompleteHandler.
const SUGGESTION_INERT_KEYS = new Set(["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Escape"]);

// Given the "(arg1, arg2, ...)" tail inserted after a function name, finds the span of the
// first argument placeholder so it can be selected for immediate overtype (e.g. inserting
// AND( selects "logical1" first). Returns a zero-length range right after "(" for 0-arg
// functions like TODAY().
function functionPlaceholderRange(suffix) {
  if (!suffix || suffix[0] != "(") {
    return null;
  }
  let depth = 0;
  let end = 1;
  while (end < suffix.length) {
    let ch = suffix[end];
    if (ch == "(") {
      depth++;
    } else if (ch == ")") {
      if (depth == 0) {
        break;
      }
      depth--;
    } else if (ch == "," && depth == 0) {
      break;
    }
    end++;
  }
  return {start: 1, end};
}

// Generated from FORMULA_FUNCTIONS: highlight any known function name the same way, regardless
// of category. Individual operators (+, &, etc.) are not colorable through this mechanism —
// editor.js only special-cases brackets/quotes and this keyword map, known v1 limitation.
const FORMULA_KEYWORD_COLOR = new Map([
  ...FORMULA_FUNCTIONS.map(f => [f.name.toLowerCase(), "teal"]),
  ["true", "blue"],
  ["false", "blue"],
  ["null", "blue"],
]);

// Matches a 15/18 chars Salesforce id with the custom object key prefix (01I).
const CUSTOM_OBJECT_ID = /^01I[a-zA-Z0-9]{12}([a-zA-Z0-9]{3})?$/;
// Tooling sobjects that carry the object a formula belongs to, by record key prefix.
const FORMULA_OWNER_BY_PREFIX = {"00N": "CustomField", "03d": "ValidationRule"};

class Model {
  // embedded: true when hosted in an iframe on a native Salesforce formula page (see
  // formula-inline.js); the formula is then exchanged with the parent page via postMessage.
  constructor(sfHost, initialFormula, {embedded = false} = {}) {
    this.sfHost = sfHost;
    this.embedded = embedded;
    // In embedded mode, never push a value to the parent before having received its formula,
    // otherwise the editor's initial empty value would wipe the native textarea.
    this.parentFormulaReceived = false;
    this.applyingParentFormula = false;
    this.reactCallback = null;
    this.spinnerCount = 0;
    this.errorMessages = [];
    this.winInnerHeight = 0;

    this.describeInfo = new DescribeInfo(this.spinFor.bind(this), () => {
      this.autocompleteState = "";
      this.editorAutocompleteHandler({newDescribe: true});
      this.didUpdate();
    });
    this.selectedObject = "";

    this.editor = null;
    this.editorMirror = null;
    this.initialScript = initialFormula || "";
    this.editHistory = new EditHistory();

    this.autocompleteState = "";
    this.autocompleteResults = {title: " ", results: []};
    this.autocompleteClick = null;
    this.autoSelectFirstSuggestion = localStorage.getItem("autoSelectFirstSuggestion") === "true"; // default to false
    this.activeSuggestion = this.autoSelectFirstSuggestion ? 0 : -1;
    // with auto-select, suggestions are only shown on demand (Ctrl+Space) so typing never selects one by accident
    this.displaySuggestion = !this.autoSelectFirstSuggestion;
    this.autocompleteResultBox = null;
    this.suggestionTop = 0;
    this.suggestionLeft = 0;

    this.problems = [];
    this.copyStatus = "";

    this.aiAssistant = new AIAssistant();
    this.aiGenerating = false;
    this.aiError = null;
  }

  title() {
    return "Formula Helper";
  }

  /**
   * Notify React that we changed something, so it will rerender the view.
   */
  didUpdate(cb) {
    if (this.reactCallback) {
      this.reactCallback(cb);
    }
  }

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

  setObject(name) {
    this.selectedObject = name;
    this.autocompleteState = "";
    if (name) {
      this.describeInfo.describeSobject(false, name);
    }
    this.didUpdate();
  }

  // Embedded mode: turns the hints scraped from the native page (an object API name, a custom
  // object id, or the id of the field / validation rule being edited) into an object API name.
  // Best effort: on failure the object stays empty and the user can pick it in the toolbar.
  async resolveObject(objectHint, recordId) {
    let toolingQuery = async soql => {
      let res = await sfConn.rest("/services/data/v" + apiVersion + "/tooling/query/?q=" + encodeURIComponent(soql));
      return res.records && res.records[0];
    };
    try {
      if (objectHint && !CUSTOM_OBJECT_ID.test(objectHint)) {
        this.setObject(objectHint);
        return;
      }
      let record = null;
      if (objectHint) {
        record = await toolingQuery("SELECT QualifiedApiName FROM EntityDefinition WHERE DurableId = '" + objectHint + "'");
        record = record && {EntityDefinition: record};
      } else if (recordId && FORMULA_OWNER_BY_PREFIX[recordId.slice(0, 3)]) {
        record = await toolingQuery("SELECT EntityDefinition.QualifiedApiName FROM " + FORMULA_OWNER_BY_PREFIX[recordId.slice(0, 3)] + " WHERE Id = '" + recordId + "'");
      }
      if (record && record.EntityDefinition && record.EntityDefinition.QualifiedApiName) {
        this.setObject(record.EntityDefinition.QualifiedApiName);
      }
    } catch (err) {
      console.error("Unable to resolve the formula object", err);
    }
  }

  // Embedded mode: formula received from the native textarea (initial value, or changed by the
  // native Insert Field / Insert Operator buttons).
  setFormulaFromParent(value) {
    this.parentFormulaReceived = true;
    if (!this.editor) {
      this.initialScript = value;
      return;
    }
    if (this.editor.value == value) {
      return;
    }
    this.applyingParentFormula = true;
    try {
      this.editor.value = value;
      this.editHistory.record();
      this.onFormulaChanged(value);
    } finally {
      this.applyingParentFormula = false;
    }
    this.didUpdate();
  }

  objectOptions() {
    let {globalStatus, globalDescribe} = this.describeInfo.describeGlobal(false);
    if (globalStatus != "ready") {
      return [];
    }
    return globalDescribe.sobjects.filter(s => s.queryable);
  }

  // --- Editor-consumer interface (pattern copied from apex-runner.js, isolated here) ---

  setEditor(editor) {
    this.editor = editor;
    editor.value = this.initialScript;
    this.editHistory.attach(editor);
    this.initialScript = null;
    this.onFormulaChanged(editor.value);
  }

  recalculateSize() {
    // No viewport-dependent content on this page.
  }

  applyEdit(value, selectionStart, selectionEnd, mode = "preserve") {
    if (this.editor) {
      this.editor.setRangeText(value, selectionStart, selectionEnd, mode);
      this.editHistory.record();
      this.onFormulaChanged(this.editor.value);
    }
  }

  undoEdit() {
    if (this.editHistory.undo()) {
      this.onFormulaChanged(this.editor.value);
    }
  }

  redoEdit() {
    if (this.editHistory.redo()) {
      this.onFormulaChanged(this.editor.value);
    }
  }

  handleEditorChange(mergeTyping) {
    this.editHistory.record(mergeTyping);
    this.onFormulaChanged(this.editor.value);
  }

  showSuggestion(force) {
    if (this.autoSelectFirstSuggestion && !force) {
      return;
    }
    this.displaySuggestion = true;
    this.activeSuggestion = this.autoSelectFirstSuggestion ? 0 : -1;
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
    let scrolltop = (this.activeSuggestion * 22) - 100;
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
    let scrolltop = (this.activeSuggestion * 22) - 100;
    this.autocompleteResultBox.scrollTop = scrolltop > 0 ? scrolltop : 0;
    this.didUpdate();
    return true;
  }

  setSuggestionPosition(top, left) {
    if (this.suggestionTop == top && this.suggestionLeft == left) {
      return;
    }
    this.suggestionTop = top;
    this.suggestionLeft = left;
    this.didUpdate();
  }

  selectSuggestion() {
    if (!this.autocompleteResults || !this.autocompleteResults.results || this.autocompleteResults.results.length == 0) {
      return;
    }
    let idx = this.activeSuggestion > -1 ? this.activeSuggestion : 0;
    let ar = this.autocompleteResults.results;
    let selStart = this.editor.selectionStart;
    let selEnd = this.editor.selectionEnd;
    let searchTerm = selStart != selEnd
      ? this.editor.value.substring(selStart, selEnd)
      : this.editor.value.substring(0, selStart).match(/[A-Za-z0-9_.]*$/)[0];
    selStart = selEnd - searchTerm.length;
    this.editor.focus();
    this.insertSuggestion(ar[idx], selStart, selEnd);
  }

  // Inserts a suggestion's value+suffix at [selStart, selEnd]. For functions, the suffix carries
  // the full "(arg1, arg2, ...)" signature with fake parameter names (see formula-functions.js);
  // the first placeholder is selected afterwards so typing immediately overtypes it, instead of
  // just placing the caret at the end like a plain field/operator insertion.
  insertSuggestion(r, selStart, selEnd) {
    this.applyEdit(r.value + (r.suffix || ""), selStart, selEnd, "end");
    if (r.autocompleteType == "relationshipName") {
      // Keep the list open on the related object's fields, e.g. "Account." → Name, Industry...
      this.displaySuggestion = true;
    } else if (this.autoSelectFirstSuggestion) {
      // the first suggestion is always active, so keeping the list open would make Enter/Tab keep selecting
      this.displaySuggestion = false;
    }
    this.activeSuggestion = this.autoSelectFirstSuggestion ? 0 : -1;
    if (r.autocompleteType == "function") {
      let placeholder = functionPlaceholderRange(r.suffix);
      if (placeholder) {
        let base = selStart + r.value.length;
        this.editor.setSelectionRange(base + placeholder.start, base + placeholder.end);
        this.hideSuggestion();
        return;
      }
    }
    this.editorAutocompleteHandler();
  }

  // --- Problems (real-time client-side checks) ---

  onFormulaChanged(value) {
    this.problems = analyzeFormula(tokenize(value));
    if (this.embedded && this.parentFormulaReceived && !this.applyingParentFormula) {
      parent.postMessage({insextFormulaChange: value}, "*");
    }
  }

  selectProblem(problem) {
    if (!this.editor) {
      return;
    }
    this.editor.focus();
    this.editor.setSelectionRange(problem.start, problem.end);
    this.didUpdate();
  }

  // --- Autocomplete ---

  resolveObjectForPath(pathParts, cb) {
    if (!this.selectedObject) {
      cb(null);
      return;
    }
    let vm = this; // eslint-disable-line consistent-this
    function walk(objectName, remainingParts) {
      if (remainingParts.length == 0) {
        cb(objectName);
        return;
      }
      let relName = remainingParts[0];
      // No onUpdate callback: DescribeInfo calls it synchronously when the describe is already
      // loaded, which would re-enter this handler forever. A describe that finishes loading
      // refreshes the suggestions through the DescribeInfo didUpdate callback (see constructor).
      let {sobjectStatus, sobjectDescribe} = vm.describeInfo.describeSobject(false, objectName);
      if (sobjectStatus != "ready" || !sobjectDescribe) {
        cb(null);
        return;
      }
      let field = sobjectDescribe.fields.find(f => f.relationshipName && f.relationshipName.toLowerCase() == relName.toLowerCase());
      if (!field || !field.referenceTo || field.referenceTo.length == 0) {
        cb(null);
        return;
      }
      // Polymorphic lookups (e.g. Owner) resolve to the first referenceTo entry, typically User.
      walk(field.referenceTo[0], remainingParts.slice(1));
    }
    walk(this.selectedObject, pathParts);
  }

  buildFieldSuggestions(objectName, term) {
    if (!objectName) {
      return [];
    }
    let {sobjectStatus, sobjectDescribe} = this.describeInfo.describeSobject(false, objectName);
    if (sobjectStatus != "ready" || !sobjectDescribe) {
      return [];
    }
    let t = term.toLowerCase();
    let fields = sobjectDescribe.fields
      .filter(f => f.name.toLowerCase().includes(t) || (f.label && f.label.toLowerCase().includes(t)))
      .map(f => ({value: f.name, title: f.label + " (" + f.name + ")", suffix: "", autocompleteType: "fieldName", dataType: (f.type || "").toLowerCase(), rank: 0}));
    // Lookups (e.g. Account for AccountId), followed by "." to traverse to the related object's fields
    let relationships = sobjectDescribe.fields
      .filter(f => f.relationshipName && f.referenceTo && f.referenceTo.length > 0)
      .filter(f => f.relationshipName.toLowerCase().includes(t) || (f.label && f.label.toLowerCase().includes(t)))
      .map(f => ({value: f.relationshipName, title: f.label + " (" + f.relationshipName + " → " + f.referenceTo.join(", ") + ")", suffix: ".", autocompleteType: "relationshipName", dataType: "", rank: 0}));
    return [...fields, ...relationships];
  }

  buildFunctionSuggestions(term) {
    let t = term.toLowerCase();
    return FORMULA_FUNCTIONS
      .filter(f => f.name.toLowerCase().includes(t))
      .map(f => ({value: f.name, title: f.signature + " — " + f.description, suffix: f.signature.slice(f.name.length), autocompleteType: "function", dataType: "", rank: 1}));
  }

  buildLiteralSuggestions(term) {
    let t = term.toLowerCase();
    return FORMULA_LITERALS
      .filter(l => l.toLowerCase().includes(t))
      .map(l => ({value: l, title: l, suffix: "", autocompleteType: "literal", dataType: "", rank: 2}));
  }

  buildOperatorSuggestions() {
    // Operators aren't alphanumeric so they can never match the (alnum-only) search term;
    // only offer them as a static low-rank fallback when the caret isn't mid-word.
    return FORMULA_OPERATORS.map(op => ({value: op, title: op, suffix: " ", autocompleteType: "operator", dataType: "", rank: 3}));
  }

  compareSuggestions(term) {
    let t = term.toLowerCase();
    function score(r) {
      let v = r.value.toLowerCase();
      if (v == t) {
        return 0;
      }
      if (v.startsWith(t)) {
        return 1;
      }
      return 2;
    }
    return (a, b) => (score(a) - score(b)) || (a.rank - b.rank) || a.value.localeCompare(b.value);
  }

  editorAutocompleteHandler(e = {}) {
    let vm = this; // eslint-disable-line consistent-this
    if (!vm.editor) {
      return;
    }
    // Arrow keys and Escape must never (re)trigger a search or pop the suggestion box open on
    // their own: arrows either navigate the already-open list (handled directly by editor.js's
    // keydown handler via next/previousSuggestion) or just move the caret through the text, and
    // Escape's job is only to hide the box (model.hideSuggestion()) — same split as data-export.js.
    if (SUGGESTION_INERT_KEYS.has(e.key)) {
      return;
    }
    let script = vm.editor.value;
    let selStart = vm.editor.selectionStart;
    let selEnd = vm.editor.selectionEnd;
    let newState = [script, selStart, selEnd].join("$");
    if (newState == vm.autocompleteState && !e.newDescribe) {
      return;
    }
    vm.autocompleteState = newState;

    let searchTerm = selStart != selEnd
      ? script.substring(selStart, selEnd)
      : script.substring(0, selStart).match(/[A-Za-z0-9_.]*$/)[0];
    selStart = selEnd - searchTerm.length;

    vm.autocompleteClick = r => {
      vm.editor.focus();
      vm.insertSuggestion(r, selStart, selEnd);
    };

    let pathParts = searchTerm.split(".");
    let term = pathParts.pop();

    vm.resolveObjectForPath(pathParts, targetObject => {
      let isTopLevel = pathParts.length == 0;
      let results = [
        ...vm.buildFieldSuggestions(targetObject, term),
        ...(isTopLevel ? vm.buildFunctionSuggestions(term) : []),
        ...(isTopLevel ? vm.buildLiteralSuggestions(term) : []),
        ...(isTopLevel ? vm.buildOperatorSuggestions() : []),
      ];
      vm.autocompleteResults = {
        title: vm.selectedObject ? "Suggestions for " + vm.selectedObject + ":" : "Select an object above for field suggestions",
        results: results.sort(vm.compareSuggestions(term))
      };
      vm.didUpdate();
    });
  }

  // --- Format & copy ---

  formatCurrentFormula() {
    if (!this.editor || this.problems.some(p => p.blocking)) {
      return;
    }
    let formatted = formatFormula(this.editor.value);
    if (formatted === this.editor.value) {
      return;
    }
    this.editor.focus();
    this.editor.setRangeText(formatted, 0, this.editor.value.length, "end");
    this.editHistory.record();
    this.onFormulaChanged(this.editor.value);
    this.didUpdate();
  }

  async copyResult() {
    let copied = await copyToClipboard(this.editor ? this.editor.value : "");
    this.copyStatus = copied ? "Copied!" : "Copy failed";
    this.didUpdate();
    setTimeout(() => {
      this.copyStatus = "";
      this.didUpdate();
    }, 1500);
  }

  // --- AI generation ---

  async generateFormulaWithAI(description) {
    if (!description || description.trim() === "") {
      this.aiError = "Please enter a description of the desired formula.";
      this.didUpdate();
      return;
    }

    const selectedProvider = localStorage.getItem("aiProvider_selected") || "";
    const apiKey = selectedProvider === "agentforce" ? null : localStorage.getItem(`aiProvider_${selectedProvider}_apiKey`);
    const promptTemplateName = selectedProvider === "agentforce" ? localStorage.getItem("aiProvider_agentforce_formulaPromptTemplateName") : null;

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
      let availableFields = [];
      if (this.selectedObject) {
        let {sobjectStatus, sobjectDescribe} = this.describeInfo.describeSobject(false, this.selectedObject);
        if (sobjectStatus == "ready" && sobjectDescribe) {
          availableFields = sobjectDescribe.fields.slice(0, 100).map(f => ({name: f.name, label: f.label, type: f.type}));
        }
      }

      const context = {
        objectName: this.selectedObject,
        availableFields,
        currentFormula: this.editor ? this.editor.value : null,
        promptTemplateName
      };

      const formula = await this.aiAssistant.generateFormula(description, selectedProvider, apiKey, context);

      if (this.editor) {
        this.applyEdit(formula, 0, this.editor.value.length, "end");
      }

      this.aiError = null;
    } catch (error) {
      console.error("Error generating formula:", error);
      this.aiError = error.message || "Error generating formula.";
    } finally {
      this.aiGenerating = false;
      this.didUpdate();
    }
  }
}

let h = React.createElement;

class App extends React.Component {
  constructor(props) {
    super(props);
    this.state = {showAIModal: false, aiDescription: ""};
    this.onClickSuggestion = this.onClickSuggestion.bind(this);
    this.onGenerateWithAI = this.onGenerateWithAI.bind(this);
    this.onAIDescriptionChange = this.onAIDescriptionChange.bind(this);
    this.onAIDescriptionKeyDown = this.onAIDescriptionKeyDown.bind(this);
    this.onCloseAIModal = this.onCloseAIModal.bind(this);
    this.handleAIGenerate = this.handleAIGenerate.bind(this);
  }
  componentDidMount() {
    let {vm} = this.props;
    vm.autocompleteResultBox = this.refs.autocompleteResultBox;
  }
  onClickSuggestion(e, r) {
    e.preventDefault();
    let {vm} = this.props;
    vm.autocompleteClick(r);
    vm.didUpdate();
  }
  onGenerateWithAI() {
    let {vm} = this.props;
    vm.aiError = null;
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
    let {vm} = this.props;
    vm.aiError = null;
    vm.didUpdate();
  }
  async handleAIGenerate() {
    let {vm} = this.props;
    if (!this.state.aiDescription || this.state.aiDescription.trim() === "") {
      return;
    }
    await vm.generateFormulaWithAI(this.state.aiDescription);
    if (!vm.aiError) {
      this.setState({showAIModal: false, aiDescription: ""});
    }
  }
  render() {
    let {vm} = this.props;
    document.title = vm.title();
    return h("div", {className: vm.embedded ? "embedded" : ""},
      vm.embedded ? null : h("div", {className: "object-bar"},
        h("img", {id: "spinner", src: SPINNER_GIF, hidden: vm.spinnerCount == 0}),
        h(SfHomeLink, {sfHost: vm.sfHost}),
        h("h1", {}, "Formula Helper")
      ),
      h("div", {className: "body"},
        vm.errorMessages.map((msg, i) => h("div", {className: "error-message", key: i}, msg)),
        h("div", {className: "formula-toolbar"},
          h("label", {htmlFor: "formula-object"}, "Object"),
          h("input", {id: "formula-object", list: "formula-object-list", value: vm.selectedObject, placeholder: "e.g. Account", onChange: e => vm.setObject(e.target.value)}),
          h("datalist", {id: "formula-object-list"}, vm.objectOptions().map(o => h("option", {value: o.name, key: o.name}))),
          h("button", {onClick: () => vm.formatCurrentFormula(), disabled: vm.problems.some(p => p.blocking), title: "Pretty-print the formula"}, "Format"),
          vm.embedded ? null : h("button", {onClick: () => vm.copyResult()}, vm.copyStatus || "Copy result"),
          vm.embedded ? h("img", {className: "embedded-spinner", src: SPINNER_GIF, hidden: vm.spinnerCount == 0}) : null,
          h("button", {onClick: this.onGenerateWithAI, title: "Generate formula with AI", className: "ai-generate-btn"}, "🤖 Generate with AI")
        ),
        h(Editor, {model: vm, keywordColor: FORMULA_KEYWORD_COLOR, keywordCaseSensitive: false, stringDelimiter: "\"", enableComments: false}),
        h("div", {className: "autocomplete-box"},
          h("div", {ref: "autocompleteResultBox", className: "autocomplete-results autocomplete-results-over", hidden: !vm.displaySuggestion || vm.autocompleteResults.results.length == 0, style: {top: vm.suggestionTop + "px", left: vm.suggestionLeft + "px"}},
            vm.autocompleteResults.results.map((r, ri) =>
              h("div", {tabIndex: 0, title: r.title, className: "autocomplete-result " + r.autocompleteType + " " + r.dataType + (ri == vm.activeSuggestion ? " active" : ""), key: r.autocompleteType + r.value, onMouseDown: e => this.onClickSuggestion(e, r)},
                h("div", {className: "autocomplete-icon"}), r.value)
            )
          )
        ),
        h("div", {className: "problems-panel"},
          h("div", {className: "problems-header"}, vm.problems.length ? vm.problems.length + " problem(s)" : "No problems detected"),
          h("ul", {}, vm.problems.map((p, i) =>
            h("li", {key: i, className: "problem-" + p.severity, onClick: () => vm.selectProblem(p)},
              "Line " + p.line + ":" + p.col + " — " + p.message)
          ))
        )
      ),
      this.state.showAIModal ? h("div", {className: "ai-modal-overlay", onClick: this.onCloseAIModal},
        h("div", {className: "ai-modal area", onClick: e => e.stopPropagation()},
          h("div", {className: "ai-modal-header"},
            h("h2", {}, "Generate Formula with AI"),
            h("button", {className: "ai-modal-close", onClick: this.onCloseAIModal, title: "Close"}, "×")
          ),
          h("div", {className: "ai-modal-body"},
            h("p", {className: "ai-modal-description"},
              "Describe in natural language the formula you want" + (vm.selectedObject ? " for " + vm.selectedObject : "") + ". For example: ",
              h("em", {}, "\"Show 'N/A' if Name is blank, otherwise the name in uppercase\"")
            ),
            h("textarea", {
              className: "ai-modal-input slds-textarea",
              placeholder: "Ex: Show 'N/A' if Name is blank, otherwise the name in uppercase",
              value: this.state.aiDescription,
              onChange: this.onAIDescriptionChange,
              onKeyDown: this.onAIDescriptionKeyDown,
              rows: 4,
              autoFocus: true
            }),
            vm.aiError ? h("div", {className: "ai-modal-error"}, vm.aiError) : null,
            h("div", {className: "ai-modal-footer"},
              h("button", {
                className: "ai-modal-cancel cancel-btn",
                onClick: this.onCloseAIModal
              }, "Cancel"),
              h("button", {
                className: "highlighted",
                disabled: !this.state.aiDescription.trim() || vm.aiGenerating,
                onClick: this.handleAIGenerate
              }, vm.aiGenerating ? "Generating..." : "Generate")
            ),
            h("p", {className: "ai-modal-hint"}, "Tip: Press Ctrl+Enter to generate quickly")
          )
        )
      ) : null
    );
  }
}

{
  let args = new URLSearchParams(location.search.slice(1));
  let sfHost = args.get("host");
  let embedded = args.get("embedded") == "1";
  if (!embedded) {
    initButton(sfHost, true);
  }
  sfConn.getSession(sfHost).then(() => {
    let root = document.getElementById("root");
    let vm = new Model(sfHost, embedded ? "" : args.get("formula") || DEFAULT_FORMULA, {embedded});
    vm.reactCallback = cb => {
      ReactDOM.render(h(App, {vm}), root, cb);
    };
    if (embedded) {
      // The parent (formula-inline.js) answers with the native textarea value, see setFormulaFromParent.
      addEventListener("message", e => {
        if (e.source == parent && typeof e.data.insextFormulaSet == "string") {
          vm.setFormulaFromParent(e.data.insextFormulaSet);
        }
      });
    }
    ReactDOM.render(h(App, {vm}), root, () => {
      if (embedded) {
        parent.postMessage({insextFormulaReady: true}, "*");
        vm.resolveObject(args.get("object"), args.get("recordId"));
        // The parent sizes the iframe to the content (toolbar, editor, problems), which changes
        // with the problems list or when the editor is resized by hand.
        new ResizeObserver(() => {
          parent.postMessage({insextFormulaHeight: Math.ceil(root.getBoundingClientRect().height)}, "*");
        }).observe(root);
      }
    });
  });

  {
    let isDragging = false;
    document.body.onmousedown = () => {
      isDragging = false;
    };
    document.body.onmousemove = e => {
      if (e.movementX || e.movementY) {
        isDragging = true;
      }
    };
    document.body.onclick = e => {
      if (!e.target.closest("a") && !isDragging) {
        let el = e.target.closest(".quick-select");
        if (el) {
          getSelection().selectAllChildren(el);
        }
      }
    };
  }
}
