package bench;

import java.util.function.Function;
import org.mozilla.javascript.Context;
import org.mozilla.javascript.ImporterTopLevel;
import org.mozilla.javascript.Scriptable;
import org.mozilla.javascript.ScriptableObject;

class RhinoEngine implements Engine {
  @Override
  public Script compile(String source) {
    org.mozilla.javascript.Script script = inContext((context) -> context.compileString(source, "script", 1, null));
    return (variables) -> inContext((context) -> {
      ImporterTopLevel scope = new ImporterTopLevel(context);
      variables.forEach((name, value) -> ScriptableObject.putProperty(scope, name, Context.javaToJS(value, scope)));
      script.exec(context, scope);
      Object response = ScriptableObject.getProperty(scope, "responseBody");
      return response == Scriptable.NOT_FOUND ? null : Context.jsToJava(response, Object.class);
    });
  }

  private static <T> T inContext(Function<Context, T> action) {
    Context context = Context.enter();
    try {
      context.setOptimizationLevel(-1);
      return action.apply(context);
    } finally {
      Context.exit();
    }
  }
}
