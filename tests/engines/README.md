# Engine test bench

Runs Maximo automation scripts in real Rhino 1.7R3 and Nashorn engines against a small fake Maximo. These are the engines of Maximo 7.6 on Java 7, and of Java 8 and newer.

```sh
npm test
```

The first run downloads the engine libraries, and JDK 17 if `JAVA_HOME` does not point to version 17 or newer. Everything goes to `.engines/`, with fixed versions and checksums. Nothing is installed system-wide.

To try the MCP server by hand, start a fake Maximo with both scripts and sample data at `http://127.0.0.1:7001/maximo`. It accepts any login:

```sh
npm run fake-maximo
```

## How it works

- `fake-maximo.js` starts one Java process per engine. It serves installed scripts at `/maximo/oslc/script/NAME`, and at `/maximo/api/script/NAME` for calls with an API key, as Maximo does.
- `java/psdi` and `java/com` imitate the Maximo classes that scripts use. Signatures follow the 7.6.1.2 API reference. Add a method only when a script needs it, and check its signature there first.
- `java/bench` holds the server, the engines, and the sample data. The SQL parser understands only simple conditions joined with `and`; anything else is an error.
- The journal lists what a script did: opened and closed sets, fetched records, changed fields, and saves. Use it to check side effects that the response does not show.
