package bench;

import javax.script.Bindings;
import javax.script.Compilable;
import javax.script.CompiledScript;
import javax.script.ScriptEngine;
import javax.script.ScriptException;
import org.openjdk.nashorn.api.scripting.NashornScriptEngineFactory;

class NashornEngine implements Engine {
  private final ScriptEngine engine = new NashornScriptEngineFactory().getScriptEngine();

  @Override
  public Script compile(String source) throws ScriptException {
    CompiledScript script = ((Compilable) engine).compile(source);
    return (variables) -> {
      Bindings bindings = engine.createBindings();
      bindings.putAll(variables);
      script.eval(bindings);
      return bindings.get("responseBody");
    };
  }
}
