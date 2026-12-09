// Hosts of the orgs known by the extension, shared by the org launcher, data transfer and the options.

export function isSalesforceHost(hostname) {
  return /\.(salesforce|force|cloudforce|visualforce|salesforce-setup|sfcrmapps|sfcrmproducts|crmforce)\.(com|mil|cn)(\.mcas\.ms)?$/i.test(hostname);
}

// Host of a localStorage key "<sfHost><settingSuffix>", or of any setting "<sfHost>_<setting>" without suffix
function keyHost(key, settingSuffix) {
  if (!settingSuffix) {
    return key.slice(0, Math.max(key.indexOf("_"), 0));
  }
  return key.endsWith(settingSuffix) ? key.slice(0, -settingSuffix.length) : "";
}

// Hosts having a setting in the extension localStorage: any setting, or only the one ending with settingSuffix
// (e.g. "_access__token" for the orgs with an OAuth token, "_customFavicon")
// Without suffix, only the keys of a Salesforce host are kept: other settings of the extension also contain "_".
export function storedHosts(settingSuffix = null) {
  let hosts = Object.keys(localStorage).map(key => keyHost(key, settingSuffix));
  return new Set(hosts.filter(host => (settingSuffix ? host != "" : isSalesforceHost(host))));
}

// Hosts of the orgs the user is logged in to (session cookie), from the background page which owns the cookies
export function sessionHosts() {
  return new Promise(resolve => {
    chrome.runtime.sendMessage({message: "getSessionHosts"}, hosts => resolve(hosts || []));
  });
}

// Orgs the user is logged in to or has settings for (any setting, or only settingSuffix)
export async function knownHosts(settingSuffix = null) {
  return [...new Set([...await sessionHosts(), ...storedHosts(settingSuffix)])];
}
