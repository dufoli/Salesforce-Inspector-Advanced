import {sfConn, apiVersion} from "./inspector.js";

// Inspired by C# System.Linq.Enumerable
export function Enumerable(iterable) {
  this[Symbol.iterator] = iterable[Symbol.iterator].bind(iterable);
}
Enumerable.prototype = {
  __proto__: function*(){}.prototype,
  *map(f) {
    for (let e of this) {
      yield f(e);
    }
  },
  *filter(f) {
    for (let e of this) {
      if (f(e)) {
        yield e;
      }
    }
  },
  *flatMap(f) {
    for (let e of this) {
      yield* f(e);
    }
  },
  *concat(other) {
    yield* this;
    yield* other;
  },
  some() {
    for (let e of this) { // eslint-disable-line no-unused-vars
      return true;
    }
    return false;
  },
  groupBy(f) {
    const mapEnum = new Map();
    for (let e of this) {
      mapEnum.set(f(e), e);
    }
    return new Enumerable(mapEnum.values());
  },
  toArray() {
    return Array.from(this);
  }
};
Enumerable.prototype.map.prototype = Enumerable.prototype;
Enumerable.prototype.filter.prototype = Enumerable.prototype;
Enumerable.prototype.flatMap.prototype = Enumerable.prototype;
Enumerable.prototype.concat.prototype = Enumerable.prototype;

// @param didUpdate: A callback function to listen for updates to describe data
// @param conn: The connection of the org to describe, see createConnection() in inspector.js
export function DescribeInfo(spinFor, didUpdate, conn = sfConn) {
  function initialState() {
    return {
      data: {global: {globalStatus: "pending", globalDescribe: null}, sobjects: null},
      tool: {global: {globalStatus: "pending", globalDescribe: null}, sobjects: null}
    };
  }
  let sobjectAllDescribes = initialState();
  function getGlobal(useToolingApi) {
    let apiDescribes = sobjectAllDescribes[useToolingApi ? "tool" : "data"];
    if (apiDescribes.global.globalStatus == "pending") {
      apiDescribes.global.globalStatus = "loading";
      apiDescribes.global.promise = conn.rest(useToolingApi ? "/services/data/v" + apiVersion + "/tooling/sobjects/" : "/services/data/v" + apiVersion + "/sobjects/").then(res => {
        apiDescribes.global.globalStatus = "ready";
        apiDescribes.global.globalDescribe = res;
        apiDescribes.sobjects = new Map();
        for (let sobjectDescribe of res.sobjects) {
          apiDescribes.sobjects.set(sobjectDescribe.name.toLowerCase(), {global: sobjectDescribe, sobject: {sobjectStatus: "pending", sobjectDescribe: null}});
        }
        didUpdate();
      }, err => {
        apiDescribes.global.globalStatus = "loadfailed";
        // Kept so pages can explain the failure, e.g. isAccessError(err) when the user has no access to the API
        apiDescribes.global.error = err;
        didUpdate();
      });
      spinFor(apiDescribes.global.promise);
    }
    return apiDescribes;
  }
  // Makes global and sobject describe API calls, and caches the results.
  // If the result of an API call is not already cashed, empty data is returned immediately, and the API call is made asynchronously.
  // The caller is notified using the didUpdate callback or the spinFor promise when the API call completes, so it can make the call again to get the cached results.
  return {
    // Returns an object with two properties:
    // - globalStatus: a string with one of the following values:
    //    "pending": (has not started loading, never returned by this function)
    //    "loading": Describe info for the api is being downloaded
    //    "loadfailed": Downloading of describe info for the api failed
    //    "ready": Describe info is available
    // - globalDescribe: contains a DescribeGlobalResult if it has been loaded
    // - error: the error thrown by the API call when globalStatus is "loadfailed"
    describeGlobal(useToolingApi) {
      return getGlobal(useToolingApi).global;
    },
    // Returns an object with two properties:
    // - sobjectStatus: a string with one of the following values:
    //    "pending": (has not started loading, never returned by this function)
    //    "notfound": The object does not exist
    //    "loading": Describe info for the object is being downloaded
    //    "loadfailed": Downloading of describe info for the object failed
    //    "ready": Describe info is available
    // - sobjectDescribe: contains a DescribeSObjectResult if the object exists and has been loaded
    // onUpdate, if given, is called exactly once: with the DescribeSObjectResult, or with null if the object is not found or its describe fails
    describeSobject(useToolingApi, sobjectName, onUpdate) {
      let apiDescribes = getGlobal(useToolingApi);
      if (!apiDescribes.sobjects) {
        if (onUpdate) {
          if (apiDescribes.global.globalStatus == "loading") {
            //call again once the global describe is loaded, to find the object in it
            let retry = () => this.describeSobject(useToolingApi, sobjectName, onUpdate);
            apiDescribes.global.promise.then(retry, retry);
          } else {
            onUpdate(null);
          }
        }
        return {sobjectStatus: apiDescribes.global.globalStatus, sobjectDescribe: null};
      }
      let sobjectInfo = apiDescribes.sobjects.get(sobjectName.toLowerCase());
      if (!sobjectInfo) {
        if (onUpdate) {
          onUpdate(null);
        }
        return {sobjectStatus: "notfound", sobjectDescribe: null};
      }
      if (sobjectInfo.sobject.sobjectStatus == "pending") {
        sobjectInfo.sobject.sobjectStatus = "loading";
        sobjectInfo.sobject.promise = conn.rest(sobjectInfo.global.urls.describe).then(res => {
          sobjectInfo.sobject.sobjectStatus = "ready";
          sobjectInfo.sobject.sobjectDescribe = res;
          didUpdate();
          if (onUpdate) {
            onUpdate(sobjectInfo.sobject.sobjectDescribe);
          }
        }, () => {
          sobjectInfo.sobject.sobjectStatus = "loadfailed";
          didUpdate();
          if (onUpdate){
            onUpdate(null);
          }
        });
        spinFor(sobjectInfo.sobject.promise);
      } else if (onUpdate && sobjectInfo.sobject.sobjectStatus == "loading") {
        //describe already requested by another caller: wait for it instead of answering null
        let notify = () => onUpdate(sobjectInfo.sobject.sobjectDescribe);
        sobjectInfo.sobject.promise.then(notify, notify);
      } else if (onUpdate){
        onUpdate(sobjectInfo.sobject.sobjectDescribe);
      }
      return sobjectInfo.sobject;
    },
    // Same as describeSobject, but returns a Promise that resolves with the DescribeSObjectResult once it becomes available (or rejects if the object/describe fails to load).
    // onUpdate is called with the DescribeSObjectResult when the promise resolves.
    describeSobjectPromise(useToolingApi, sobjectName, onUpdate) {
      return new Promise((resolve, reject) => {
        let attempt = () => {
          let apiDescribes = getGlobal(useToolingApi);
          if (apiDescribes.global.globalStatus == "loadfailed") {
            reject(new Error("Failed to load global describe"));
            return;
          }
          if (!apiDescribes.sobjects) {
            apiDescribes.global.promise.then(attempt);
            return;
          }
          let sobjectInfo = apiDescribes.sobjects.get(sobjectName.toLowerCase());
          if (!sobjectInfo) {
            reject(new Error("Object not found: " + sobjectName));
            return;
          }
          if (sobjectInfo.sobject.sobjectStatus == "pending" || sobjectInfo.sobject.sobjectStatus == "loading") {
            this.describeSobject(useToolingApi, sobjectName);
            sobjectInfo.sobject.promise.then(attempt);
            return;
          }
          if (sobjectInfo.sobject.sobjectStatus == "loadfailed") {
            reject(new Error("Failed to describe sobject: " + sobjectName));
            return;
          }
          if (onUpdate) {
            onUpdate(sobjectInfo.sobject.sobjectDescribe);
          }
          resolve(sobjectInfo.sobject.sobjectDescribe);
        };
        attempt();
      });
    },
    reloadAll() {
      sobjectAllDescribes = initialState();
      didUpdate();
    }
  };
}

// Pluralize a numeric value by adding an s (or optional suffix) if it is not 1
export function s(num, suffix = "s") {
  return num == 1 ? "" : suffix;
}

// SOQL string literal of a value, with its quotes and backslashes escaped
export function soqlString(value) {
  return "'" + String(value).replace(/([\\'])/g, "\\$1") + "'";
}

// Convert a 2D table array to HTML table string
// @param table: Array of rows, where first row is header: [[header1, header2, ...], [row1col1, row1col2, ...], ...]
// Callers limit the number of rows (1000), a larger copy only puts the text in the clipboard
export function tableToHtml(table) {
  if (!table || table.length === 0) {
    return null;
  }
  const header = table[0];
  const rows = table.slice(1);

  // Escape HTML entities
  function escapeHtml(text) {
    if (text == null) {
      return "";
    }
    const str = String(text);
    return str
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  let html = "<table><thead><tr>";
  for (let cell of header) {
    html += "<th>" + escapeHtml(cell) + "</th>";
  }
  html += "</tr></thead><tbody>";

  for (let row of rows) {
    html += "<tr>";
    for (let cell of row) {
      html += "<td>" + escapeHtml(cell) + "</td>";
    }
    html += "</tr>";
  }

  html += "</tbody></table>";
  return html;
}

// Convert a RecordTable instance to a simple 2D array of strings
// @param recordTable: RecordTable instance with getVisibleTable() and cellToString() methods
export function recordTableToArray(recordTable) {
  if (!recordTable || !recordTable.getVisibleTable) {
    return null;
  }
  const visibleTable = recordTable.getVisibleTable();
  if (!visibleTable || visibleTable.length === 0) {
    return null;
  }
  return visibleTable.map(row => row.map(cell => recordTable.cellToString ? recordTable.cellToString(cell) : String(cell == null ? "" : cell)));
}

// Unit tests run the pages in an iframe of test-framework.html, and read the result from it.
// Reading a property of a cross-origin parent (e.g. a page embedded in Salesforce) throws a SecurityError.
function isInUnitTest() {
  try {
    return Boolean(parent && parent.isUnitTest);
  } catch (e) {
    return false;
  }
}

// Copy text to the clipboard, without rendering it, since rendering is slow.
// Returns true if the text was copied.
export async function copyToClipboard(value, html = null) {
  if (isInUnitTest()) { // for unit tests
    parent.testClipboardValue = value;
    return true;
  }
  if (navigator.clipboard && window.ClipboardItem) {
    try {
      const clipboardItems = {};
      clipboardItems["text/plain"] = new Blob([value], {type: "text/plain"});
      if (html) {
        clipboardItems["text/html"] = new Blob([html], {type: "text/html"});
      }
      await navigator.clipboard.write([
        new ClipboardItem(clipboardItems)
      ]);
      return true;
    } catch (e) {
      console.warn("Clipboard API failed, fallback to execCommand", e);
    }
  }

  // Use execCommand to trigger an oncopy event and use an event handler to copy the text to the clipboard.
  // The oncopy event only works on editable elements, e.g. an input field.
  let temp = document.createElement("input");
  // The oncopy event only works if there is something selected in the editable element.
  temp.value = "temp";
  temp.addEventListener("copy", e => {
    e.clipboardData.setData("text/plain", value);
    if (html) {
      e.clipboardData.setData("text/html", html);
    }
    e.preventDefault();
  });
  document.body.appendChild(temp);
  try {
    // The oncopy event only works if there is something selected in the editable element.
    temp.select();
    // Trigger the oncopy event
    let success = document.execCommand("copy");
    if (!success) {
      alert("Copy failed");
    }
    return success;
  } finally {
    document.body.removeChild(temp);
  }
}

