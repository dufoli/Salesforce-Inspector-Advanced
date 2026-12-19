let lastApiVersion = "68.0";
if (localStorage.getItem("apiVersion") == lastApiVersion) {
  localStorage.removeItem("apiVersion");
  //do not keep if last version is selected in order to update to last vrsion on update of SFI.
}
let currentBrowser;
if (typeof browser === "undefined") {
  currentBrowser = chrome;
} else {
  currentBrowser = browser;
}
export let apiVersion = localStorage.getItem("apiVersion") == null ? lastApiVersion : localStorage.getItem("apiVersion");
export let sessionError;
export let sfConn = {
  async authenticate(sfHost) {
    const browser = navigator.userAgent.includes("Chrome") ? "chrome" : "moz";
    const clientId = this.getClientId(sfHost);
    //generate code challenge and code verifier
    let pkceRsp = await fetch(`https://${sfHost}/services/oauth2/pkce/generator?`);
    let pkceData = await pkceRsp.json();
    const codeChallengeMethod = pkceData.code_challenge_method || "S256";
    const codeChallenge = pkceData.code_challenge;
    const codeVerifier = pkceData.code_verifier;
    localStorage.setItem(sfHost + "_codeVerifier", codeVerifier);
    /* TODO
    other solution generate on client side :
    it mean generate a code_verifier : 43 to 128 of unreserverChar
    [A-Z] / [a-z] / [0-9] / "-" / "." / "_" / "~"
    then
    https://github.com/emn178/js-sha256/blob/master/src/sha256.js
    code_challenge = BASE64URL-ENCODE(SHA256(ASCII(code_verifier)))
    as specify in https://datatracker.ietf.org/doc/rfc7636/
    chapter 5.2
    store it in localStorage
    */
    const redirectUri = `${browser}-extension://${chrome.i18n.getMessage("@@extension_id")}/data-export.html`;
    let url = `https://${sfHost}/services/oauth2/authorize?client_id=${clientId}&redirect_uri=${encodeURIComponent(redirectUri)}&response_type=code&code_challenge=${codeChallenge}&code_challenge_method=${codeChallengeMethod}&state=${encodeURIComponent(sfHost)}`;
    let a = document.createElement("a");
    a.href = url;
    a.target = "_blank";
    a.click();
  },
  getClientId(sfHost) {
    let DEFAULT_CLIENT_ID;
    if (chrome.i18n.getMessage("@@extension_id") != "dbfimaflmomgldabcphgolbeoamjogji") { //dev client id
      DEFAULT_CLIENT_ID = "3MVG9HxRZv05HarSKNB3JdB1Ov7RF9odlfnYj4l765rcdwRU0s7ApmRj7W4pmLPGCie0bELYeaNzVBoRoZOnk";
    } else { //prod client id
      DEFAULT_CLIENT_ID = "3MVG9HxRZv05HarSKNB3JdB1Ov0GpOJszqSrGp5zIP4bQ2IIWODNmOo54LhwU5sTClY1BmrKC0i_hEeQCOlbk";
    }
    return localStorage.getItem(sfHost + "_clientId") ? localStorage.getItem(sfHost + "_clientId") : DEFAULT_CLIENT_ID;
  },
  async getSession(sfHost) {
    const ACCESS_TOKEN = "access__token";
    const browser = navigator.userAgent.includes("Chrome") ? "chrome" : "moz";
    //get url parameters to extract code and state
    //only the page's main connection handles the OAuth redirect, connections from createConnection() target another org
    const isMainConnection = this === sfConn;
    const url = new URL(window.location.href);
    const params = new URLSearchParams(url.search);
    const codeParam = isMainConnection ? params.get("code") : null;
    const stateParam = isMainConnection ? params.get("state") : null;
    //state carries the host of the OAuth flow, it is only trusted together with an authorization code
    if (codeParam && stateParam) {
      sfHost = decodeURIComponent(stateParam);
    }
    sfHost = getMyDomain(sfHost);
    this.instanceHostname = sfHost;
    this.otherOrg = !isMainConnection;
    if (codeParam) {
      try {
        const codeVerifier = localStorage.getItem(sfHost + "_codeVerifier");
        if (!codeVerifier) {
          throw new Error("Code verifier not found. Please authenticate again.");
        }
        const redirectUri = `${browser}-extension://${chrome.i18n.getMessage("@@extension_id")}/data-export.html`;

        const formBody = `grant_type=authorization_code&code=${encodeURIComponent(codeParam)}&code_verifier=${encodeURIComponent(codeVerifier)}&client_id=${this.getClientId(sfHost)}&redirect_uri=${encodeURIComponent(redirectUri)}`;
        const tokenResponse = await fetch(`https://${sfHost}/services/oauth2/token`, {method: "POST", headers: {"Content-Type": "application/x-www-form-urlencoded"}, body: formBody});
        const data = await tokenResponse.json();
        if (!tokenResponse.ok) {
          throw new Error(data.error_description ?? "Failed to get access token");
        }
        const accessToken = data.access_token;
        localStorage.setItem(sfHost + "_" + ACCESS_TOKEN, accessToken);
        this.sessionId = accessToken;
        localStorage.removeItem(sfHost + "_codeVerifier");
      } finally {
        //remove from browser history the state and code param, also on failure: a code is single use, a reload must not send it again
        params.delete("code");
        params.delete("state");
        params.set("host", sfHost);
        url.search = params.toString();
        history.replaceState(null, document.title, url);
      }
    } else {
      const oldToken = localStorage.getItem(sfHost + "_" + ACCESS_TOKEN);
      if (oldToken) {
        this.sessionId = oldToken;
      } else {
        let message = await this.getCookieSession(sfHost);
        if (message) {
          this.instanceHostname = getMyDomain(message.hostname);
          this.sessionId = message.key;
          //only set localstorage with oauth flow
          //localStorage.setItem(sfHost + "_" + ACCESS_TOKEN, message.key);
        }
      }
    }
    const IS_SANDBOX = "isSandbox";
    if (this.sessionId && localStorage.getItem(sfHost + "_" + IS_SANDBOX) == null) {
      //awaited so that pages built right after getSession read the flag on first load (only one call per org, then cached)
      try {
        let res = await this.rest("/services/data/v" + apiVersion + "/query/?q=SELECT+IsSandbox,+InstanceName+FROM+Organization", {logErrors: false});
        let org = res && res.records && res.records[0];
        if (org) {
          localStorage.setItem(sfHost + "_" + IS_SANDBOX, org.IsSandbox);
          localStorage.setItem(sfHost + "_orgInstance", org.InstanceName);
        }
      } catch (e) {
        if (isAccessError(e)) {
          //the user cannot query Organization (e.g. no View Setup and Configuration): guess from the domain and cache it,
          //so the denied query is not sent again on every page load ("false" only means the production styling, the safe default)
          localStorage.setItem(sfHost + "_" + IS_SANDBOX, isSandboxHost(this.instanceHostname || sfHost));
        } else {
          //not blocking: the page loads anyway and the probe is retried on the next getSession
          console.warn("Could not detect if the org is a sandbox", e);
        }
      }
    }
  },

  // Session from the cookie of the org, read by the background page
  getCookieSession(sfHost) {
    return new Promise(resolve =>
      currentBrowser.runtime.sendMessage({message: "getSession", sfHost, otherOrg: this.otherOrg}, resolve));
  },

  async rest(url, options = {}) {
    //options are kept as given, to replay the request with another session
    //onResponseHeaders: called on success with a function returning a header of the response (e.g. Sforce-Locator of Bulk API 2.0)
    let {logErrors = true, method = "GET", api = "normal", body = undefined, bodyType = "json", responseType = "json", headers = {}, progressHandler = null, withoutCache = false, onResponseHeaders = null} = options;
    const requestUrl = url;
    if (!this.instanceHostname) {
      throw new Error("Instance Hostname not found");
    }

    let xhr = new XMLHttpRequest();
    if ((!url.includes("/executeAnonymous/")) && !withoutCache){
      url += (url.includes("?") ? "&" : "?") + "cache=" + Math.random();
    }
    const sfHost = "https://" + this.instanceHostname;
    let finalUrl = new URL(url, sfHost);
    xhr.open(method, finalUrl.toString(), true);

    xhr.setRequestHeader("Accept", "application/json; charset=UTF-8");
    xhr.setRequestHeader("Sforce-Call-Options", "client=SalesforceInspectorAdvanced");

    if (api == "bulk") {
      xhr.setRequestHeader("X-SFDC-Session", this.sessionId);
    } else if (api == "normal") {
      xhr.setRequestHeader("Authorization", "Bearer " + this.sessionId);
    } else {
      throw new Error("Unknown api");
    }

    if (body !== undefined) {
      if (bodyType == "json") {
        body = JSON.stringify(body);
        xhr.setRequestHeader("Content-Type", "application/json; charset=UTF-8");
      } else if (bodyType == "raw") {
        // Do nothing
      } else if (bodyType == "csv") {
        xhr.setRequestHeader("Content-Type", "text/csv; charset=UTF-8");
        // Do nothing
      } else if (bodyType == "xml") {
        // Do nothing
        xhr.setRequestHeader("Content-Type", "text/xml; charset=UTF-8");
      } else {
        throw new Error("Unknown bodyType");
      }
    }

    for (let [name, value] of Object.entries(headers)) {
      xhr.setRequestHeader(name, value);
    }

    xhr.responseType = responseType;
    await new Promise((resolve, reject) => {
      if (progressHandler) {
        progressHandler.abort = () => {
          let err = new Error("The request was aborted.");
          err.name = "AbortError";
          reject(err);
          xhr.abort();
        };
      }

      xhr.onreadystatechange = () => {
        if (xhr.readyState == 4) {
          resolve();
        }
      };
      xhr.send(body);
    });
    if (xhr.status >= 200 && xhr.status < 300) {
      if (onResponseHeaders) {
        onResponseHeaders(name => xhr.getResponseHeader(name));
      }
      return xhr.response;
    } else if (xhr.status == 0) {
      if (logErrors) { console.error("Received no response from Salesforce REST API", xhr); }
      let err = new Error();
      err.name = "SalesforceRestError";
      err.message = "Network error, offline or timeout";
      throw err;
    } else if (xhr.status == 401) {
      let error = Array.isArray(xhr.response) && xhr.response.length > 0 && xhr.response[0].message ? xhr.response[0].message : "New access token needed";
      const ACCESS_TOKEN = "_access__token";
      let oldToken = localStorage.getItem(this.instanceHostname + ACCESS_TOKEN);
      if (oldToken){
        if (this.sessionId == oldToken) {
          //the stored OAuth token is rejected (expired or revoked): use the session cookie if the user is logged in to the org.
          //The token is kept (data transfer lists the orgs with a token, and the banner is still shown if the cookie fails too)
          let cookieSession = await this.getCookieSession(this.instanceHostname);
          if (cookieSession && cookieSession.key && cookieSession.key != oldToken) {
            console.warn("OAuth access token rejected (" + error + "), using the session cookie instead");
            this.instanceHostname = getMyDomain(cookieSession.hostname);
            this.sessionId = cookieSession.key;
            return this.rest(requestUrl, options);
          }
        }
        sessionError = error;
        showInvalidTokenBanner();
      }
      let err = new Error();
      err.name = "Unauthorized";
      err.message = error;
      throw err;
    } else if (xhr.status == 431) {
      let err = new Error();
      err.name = "Bad Message";
      err.message = "Request Header Fields Too Large";
      throw err;
    } else if (xhr.status == 414) {
      let err = new Error();
      err.name = "Bad Message";
      err.message = "URI Too Long";
      throw err;
    } else {
      if (logErrors) { console.error("Received error response from Salesforce REST API", xhr); }
      let err = new Error();
      err.name = "SalesforceRestError";
      err.status = xhr.status; // used by isAccessError
      err.detail = xhr.response;
      if (Array.isArray(err.detail)) {
        err.message = err.detail.map(err => `${err.errorCode}: ${err.message}${err.fields && err.fields.length > 0 ? ` [${err.fields.join(", ")}]` : ""}`).join("\n");
      } else if (xhr.response == null || xhr.response === "") {
        err.message = "HTTP error " + xhr.status + " " + xhr.statusText;
      } else if (typeof xhr.response == "string") {
        err.message = xhr.response;
      } else if (xhr.response instanceof Document) {
        err.message = "HTTP error " + xhr.status + " " + xhr.statusText + "\n" + new XMLSerializer().serializeToString(xhr.response);
      } else {
        err.message = JSON.stringify(xhr.response);
      }
      throw err;
    }
  },

  wsdl(apiVersion, apiName) {
    let wsdl = {
      Enterprise: {
        servicePortAddress: "/services/Soap/c/" + apiVersion,
        targetNamespaces: ' xmlns="urn:enterprise.soap.sforce.com" xmlns:sf="urn:sobject.enterprise.soap.sforce.com"',
        apiName: "Enterprise",
        wsdlUrl: "/soap/wsdl.jsp?type=*&ver_aircall=2.14&ver_b2bma=1.7&ver_dfsle=6.7&ver_dsfs=7.0&ver_efl=1.5&ver_Profile2PermSet=3.8&ver_relateiq=2.0&ver_sf_chttr_apps=1.20&ver_sf_com_apps=1.7"
      },
      Partner: {
        servicePortAddress: "/services/Soap/u/" + apiVersion,
        targetNamespaces: ' xmlns="urn:partner.soap.sforce.com" xmlns:sf="urn:sobject.partner.soap.sforce.com"',
        apiName: "Partner",
        wsdlUrl: "/soap/wsdl.jsp"
      },
      Apex: {
        servicePortAddress: "/services/Soap/s/" + apiVersion,
        targetNamespaces: ' xmlns="http://soap.sforce.com/2006/08/apex"',
        apiName: "Apex",
        wsdlUrl: "/services/wsdl/apex"
      },
      Metadata: {
        servicePortAddress: "/services/Soap/m/" + apiVersion,
        targetNamespaces: ' xmlns="http://soap.sforce.com/2006/04/metadata"',
        apiName: "Metadata",
        wsdlUrl: "/services/wsdl/metadata"
      },
      Tooling: {
        servicePortAddress: "/services/Soap/T/" + apiVersion,
        targetNamespaces: ' xmlns="urn:tooling.soap.sforce.com" xmlns:sf="urn:sobject.tooling.soap.sforce.com" xmlns:mns="urn:metadata.tooling.soap.sforce.com"',
        apiName: "Tooling",
        wsdlUrl: "/services/wsdl/tooling"
      }
    };
    if (apiName) {
      wsdl = wsdl[apiName];
    }
    return wsdl;
  },

  formatSoapMessage(wsdl, method, args, headers) {
    let sessionHeaderKey = wsdl.apiName == "Metadata" ? "met:SessionHeader" : "SessionHeader";
    let sessionIdKey = wsdl.apiName == "Metadata" ? "met:sessionId" : "sessionId";
    let requestMethod = wsdl.apiName == "Metadata" ? `met:${method}` : method;
    let requestAttributes = [
      'xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/"',
      'xmlns:xsd="http://www.w3.org/2001/XMLSchema"',
      'xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"',
    ];
    if (wsdl.apiName == "Metadata") {
      requestAttributes.push('xmlns:met="http://soap.sforce.com/2006/04/metadata"');
    }
    return XML.stringify({
      name: "soapenv:Envelope",
      attributes: ` ${requestAttributes.join(" ")}${wsdl.targetNamespaces}`,
      value: {
        "soapenv:Header": Object.assign({}, {[sessionHeaderKey]: {[sessionIdKey]: this.sessionId}}, headers),
        "soapenv:Body": {[requestMethod]: args}
      }
    });
  },
  // Shared by the page header and the page model, so the user info is requested only once per page
  getUserInfo() {
    if (!this.userInfoPromise) {
      //do not cache a failure, so the next caller can retry
      this.userInfoPromise = this.soap(this.wsdl(apiVersion, "Partner"), "getUserInfo", {}).catch(e => {
        this.userInfoPromise = null;
        throw e;
      });
    }
    return this.userInfoPromise;
  },
  async soap(wsdl, method, args, {headers} = {}) {
    if (!this.instanceHostname || !this.sessionId) {
      throw new Error("Session not found");
    }

    let xhr = new XMLHttpRequest();
    xhr.open("POST", "https://" + this.instanceHostname + wsdl.servicePortAddress + "?cache=" + Math.random(), true);
    xhr.setRequestHeader("Content-Type", "text/xml");
    xhr.setRequestHeader("SOAPAction", '""');
    xhr.setRequestHeader("CallOptions", "client:SalesforceInspectorAdvanced");

    let requestBody;
    if (typeof args == "string") {
      requestBody = args;
    } else {
      requestBody = this.formatSoapMessage(wsdl, method, args, headers);
    }
    xhr.responseType = "document";
    await new Promise(resolve => {
      xhr.onreadystatechange = () => {
        if (xhr.readyState == 4) {
          resolve(xhr);
        }
      };
      xhr.send(requestBody);
    });
    if (xhr.status == 200) {
      if (method) {
        let responseBody = xhr.response.querySelector(method + "Response");
        if (responseBody) {
          return XML.parse(responseBody).result;
        }
      } else {
        //raw request (Explore API): no method name to look for, return the whole content of the SOAP Body
        let soapBody = xhr.response && xhr.response.querySelector("Body");
        let content = soapBody && soapBody.firstElementChild;
        if (content) {
          return {[content.localName]: XML.parse(content)};
        }
      }
      let err = new Error();
      err.name = "SalesforceSoapError";
      err.detail = xhr.response;
      err.message = "Unexpected SOAP response" + (method ? ", " + method + "Response not found" : "");
      throw err;
    } else {
      console.error("Received error response from Salesforce SOAP API", xhr);
      let err = new Error();
      err.name = "SalesforceSoapError";
      err.status = xhr.status; // used by isAccessError
      err.detail = xhr.response;
      try {
        err.message = xhr.response.querySelector("faultstring").textContent;
      } catch (ex) {
        err.message = "HTTP error " + xhr.status + " " + xhr.statusText;
      }
      throw err;
    }
  },

  asArray(x) {
    if (!x) return [];
    if (x instanceof Array) return x;
    return [x];
  },

};

// Salesforce error codes meaning the current user is not allowed to use an object, a feature or an API
// (missing permission such as View Setup and Configuration, feature not enabled in the org, API restricted...)
const accessErrorCodes = new Set([
  "INSUFFICIENT_ACCESS",
  "INSUFFICIENT_ACCESS_OR_READONLY",
  "INVALID_TYPE", // object not visible to the user (e.g. Tooling objects without View Setup)
  "API_DISABLED_FOR_ORG",
  "API_CURRENTLY_DISABLED",
  "FUNCTIONALITY_NOT_ENABLED",
  "NOT_AVAILABLE"
]);

/**
 * Whether an error thrown by sfConn.rest or sfConn.soap means the current user has no access to the object/feature
 * (as opposed to a network error, an expired session or a bad request), so the UI can hide what the user can't use.
 * @param {Error} err error thrown by sfConn.rest / sfConn.soap
 * @returns {boolean}
 */
export function isAccessError(err) {
  if (!err || (err.name != "SalesforceRestError" && err.name != "SalesforceSoapError")) {
    return false; // network error, expired session (Unauthorized), abort...
  }
  if (err.status == 403) {
    return true;
  }
  // REST: [{errorCode, message}]
  if (Array.isArray(err.detail)) {
    return err.detail.some(detail => accessErrorCodes.has(detail.errorCode));
  }
  // SOAP: <faultcode>sf:INSUFFICIENT_ACCESS</faultcode>
  if (err.detail instanceof Document) {
    let faultCode = err.detail.querySelector("faultcode")?.textContent || "";
    return accessErrorCodes.has(faultCode.replace(/^.*:/, ""));
  }
  return false;
}

/**
 * Whether a Salesforce host name is the one of a sandbox or a scratch org, for when the Organization object
 * cannot be queried. Only recognizes the formats reserved to sandboxes, so false also means "unknown".
 * Enhanced domains: mydomain--sbx.sandbox.my.salesforce.com, mydomain.scratch.my.salesforce.com
 * Legacy: mydomain--sbx.cs42.my.salesforce.com, mydomain--sbx.my.salesforce.com, cs42.salesforce.com
 * @param {string} host
 * @returns {boolean}
 */
export function isSandboxHost(host) {
  return /\.(sandbox|scratch)\.|--[^.]+\.(cs\d+\.)?my\.salesforce\.com$|^cs\d+\./i.test(host || "");
}

// Creates an additional connection, e.g. to copy data to another org, while sfConn stays the connection of the current page.
// Call getSession(sfHost) on it before use: it reuses an OAuth token stored for that org, or the session cookie if the user is logged in to it.
export function createConnection() {
  let conn = Object.create(sfConn);
  conn.instanceHostname = null;
  conn.sessionId = null;
  conn.userInfoPromise = null;
  return conn;
}

class XML {
  static stringify({name, attributes, value}) {
    //elements are created in the namespace of their prefix (the default namespace when unprefixed), as declared on the root element,
    //so that the serializer does not undeclare the default namespace with xmlns="" on each child element
    function createElement(key) {
      let separator = key.indexOf(":");
      let namespace = doc.documentElement.lookupNamespaceURI(separator < 0 ? null : key.substring(0, separator));
      return namespace ? doc.createElementNS(namespace, key) : doc.createElement(key);
    }
    function buildRequest(el, params) {
      if (params == null) {
        el.setAttribute("xsi:nil", "true");
      } else if (typeof params == "object") {
        for (let [key, value] of Object.entries(params)) {
          if (key == "_") {
            if (value == null) {
              el.setAttribute("xsi:nil", "true");
            } else {
              el.textContent = value;
            }
          } else if (key == "$xsi:type") {
            el.setAttribute("xsi:type", value);
          } else if (value === undefined) {
            // ignore
          } else if (Array.isArray(value)) {
            for (let element of value) {
              let x = createElement(key);
              buildRequest(x, element);
              el.appendChild(x);
            }
          } else {
            let x = createElement(key);
            buildRequest(x, value);
            el.appendChild(x);
          }
        }
      } else {
        el.textContent = params;
      }
    }
    let doc = new DOMParser().parseFromString("<" + name + attributes + "/>", "text/xml");
    buildRequest(doc.documentElement, value);
    return '<?xml version="1.0" encoding="UTF-8"?>' + new XMLSerializer().serializeToString(doc);
  }

  static parse(element) {
    function parseResponse(element) {
      let str = ""; // XSD Simple Type value
      let obj = null; // XSD Complex Type value
      // If the element has child elements, it is a complex type. Otherwise we assume it is a simple type.
      if (element.getAttribute("xsi:nil") == "true") {
        return null;
      }
      let type = element.getAttribute("xsi:type");
      if (type) {
        // Salesforce never sets the xsi:type attribute on simple types. It is only used on sObjects.
        obj = {
          "$xsi:type": type
        };
      }
      for (let child = element.firstChild; child != null; child = child.nextSibling) {
        if (child instanceof CharacterData) {
          str += child.data;
        } else if (child instanceof Element) {
          if (obj == null) {
            obj = {};
          }
          let name = child.localName;
          let content = parseResponse(child);
          if (name in obj) {
            if (obj[name] instanceof Array) {
              obj[name].push(content);
            } else {
              obj[name] = [obj[name], content];
            }
          } else {
            obj[name] = content;
          }
        } else {
          throw new Error("Unknown child node type");
        }
      }
      return obj || str;
    }
    return parseResponse(element);
  }
}

function getMyDomain(host) {
  if (host) {
    const myDomain = host
      .replace(/\.lightning\.force\./, ".my.salesforce.") //avoid HTTP redirect (that would cause Authorization header to be dropped)
      .replace(/\.mcas\.ms$/, "") //remove trailing .mcas.ms if the client uses Microsoft Defender for Cloud Apps
      .replace(/\.lightning\.([^.]+)\.force\.com$/, ".my.$1.salesforce.com"); //new url format
    return myDomain;
  }
  return host;
}

function showInvalidTokenBanner(){
  const containerToShow = document.getElementById("invalidTokenBanner");
  if (containerToShow) { containerToShow.classList.remove("hide"); }
  const containerToMask = document.getElementById("mainTabs");
  if (containerToMask) { containerToMask.classList.add("mask"); }
}


