/**
 * Java strings can be null, and Rhino returns them as objects.
 * @param {any} text
 */
function toText(text) {
  return text === null ? '' : String(text);
}

/** @returns {Record<string, any>} */
function describeServer() {
  var versions = Packages.psdi.server.MXServer.getMXServer().getMXServerVersion();
  var maximoVersion = [];
  for (var index = 0; index < versions.length; index++) {
    maximoVersion.push(toText(versions[index]));
  }
  return {
    maximoVersion: maximoVersion,
    engine: typeof Java === 'undefined' ? 'Rhino' : 'Nashorn',
    javaVersion: toText(Packages.java.lang.System.getProperty('java.version')),
    timeZone: toText(Packages.java.util.TimeZone.getDefault().getID()),
    user: toText(request.getUserInfo().getUserName())
  };
}
