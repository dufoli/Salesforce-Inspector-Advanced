// Trace flags (Tooling API) logging the activity of a user in debug logs.
// Shared by the popup (Enable/Disable Logs of a user), Apex Runner and Apex Code.
import {sfConn, apiVersion} from "./inspector.js";
import {soqlString} from "./data-load.js";

const traceFlagFields = "Id, LogType, StartDate, ExpirationDate, DebugLevelId, DebugLevel.DeveloperName";

function toolingUrl(path) {
  return "/services/data/v" + apiVersion + "/tooling/" + path;
}

async function toolingQuery(soql) {
  let result = await sfConn.rest(toolingUrl("query/?q=" + encodeURIComponent(soql)));
  return result.records;
}

// Duration of a trace flag, from the options (Debug Log Time in minutes)
export function debugLogMinutes() {
  return Number(localStorage.getItem("debugLogTimeMinutes")) || 15;
}

/**
 * Change to make on the trace flags of the user so that its activity is logged from now until a date:
 * null when an active trace flag already lasts until then, otherwise the trace flag of this log type to update
 * (Salesforce allows one trace flag per log type and user) or to insert (no id).
 */
export function traceFlagChange(traceFlags, now, until, logType = "DEVELOPER_LOG") {
  if (activeTraceFlag(traceFlags, now, until)) {
    return null;
  }
  let flag = traceFlags.find(f => f.LogType == logType);
  let body = {StartDate: now.toISOString(), ExpirationDate: until.toISOString()};
  return flag ? {id: flag.Id, body} : {id: null, body: Object.assign({LogType: logType}, body)};
}

function activeTraceFlag(traceFlags, now, until) {
  return traceFlags.find(f => (!f.StartDate || new Date(f.StartDate) <= now) && new Date(f.ExpirationDate) >= until);
}

// Trace flags of the user that log its activity now, the longest first
export function queryActiveTraceFlags(userId) {
  return toolingQuery("SELECT " + traceFlagFields + " FROM TraceFlag WHERE TracedEntityId = " + soqlString(userId)
    + " AND ExpirationDate > " + new Date().toISOString() + " ORDER BY ExpirationDate DESC");
}

/**
 * Logs the activity of the user from now for the duration of the options: keeps an active trace flag lasting long enough,
 * otherwise extends its trace flag of this log type or inserts one, with the debug level of the options.
 * USER_DEBUG traces another user, DEVELOPER_LOG the current user from the developer tools.
 * @returns the trace flag logging the user, with the fields of queryActiveTraceFlags
 */
export async function enableTraceFlag(sfHost, userId, logType) {
  let now = new Date();
  let until = new Date(now.getTime() + (debugLogMinutes() * 60 * 1000));
  let traceFlags = await toolingQuery("SELECT " + traceFlagFields + " FROM TraceFlag WHERE TracedEntityId = " + soqlString(userId)
    + " AND LogType IN ('DEVELOPER_LOG', 'USER_DEBUG')");
  let change = traceFlagChange(traceFlags, now, until, logType);
  if (!change) {
    return activeTraceFlag(traceFlags, now, until);
  }
  let debugLevel = localStorage.getItem(sfHost + "_debugLogDebugLevel") || "SFDC_DevConsole";
  let body = Object.assign({}, change.body);
  let flag = traceFlags.find(f => f.Id == change.id);
  // the extended trace flag takes the debug level of the options too
  if (!flag || flag.DebugLevel?.DeveloperName != debugLevel) {
    body.DebugLevelId = await debugLevelId(debugLevel);
  }
  if (flag) {
    await sfConn.rest(toolingUrl("sobjects/TraceFlag/" + flag.Id), {method: "PATCH", body});
    return Object.assign({}, flag, body, {DebugLevel: {DeveloperName: debugLevel}});
  }
  body.TracedEntityId = userId;
  let result = await sfConn.rest(toolingUrl("sobjects/TraceFlag/"), {method: "POST", body});
  return Object.assign({Id: result.id, DebugLevel: {DeveloperName: debugLevel}}, body);
}

async function debugLevelId(debugLevel) {
  let debugLevels = await toolingQuery("SELECT Id FROM DebugLevel WHERE DeveloperName = " + soqlString(debugLevel));
  if (debugLevels.length == 0) {
    throw new Error("Debug level \"" + debugLevel + "\" not found, change it in the options (Debug Log Debug Level).");
  }
  return debugLevels[0].Id;
}

export function deleteTraceFlags(traceFlags) {
  return Promise.all(traceFlags.map(f => sfConn.rest(toolingUrl("sobjects/TraceFlag/" + f.Id), {method: "DELETE"})));
}
