package bench;

import java.util.Map;

interface Engine {
  /** Compiles a script once for all its calls, as Maximo does. */
  Script compile(String source) throws Exception;

  interface Script {
    /** Runs the script with its implicit variables and returns its "responseBody", or null. */
    Object run(Map<String, Object> variables) throws Exception;
  }
}
