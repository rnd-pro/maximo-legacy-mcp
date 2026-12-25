package bench;

import com.ibm.tivoli.maximo.oslc.provider.OslcRequest;
import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Map;

public class FakeMaximo {
  private static final String SCRIPT_PATH = "/maximo/oslc/script/";
  private static final String API_KEY_SCRIPT_PATH = "/maximo/api/script/";
  private static final String INSTALL_PATH = "/bench/scripts/";
  private final Map<String, Engine.Script> scripts = new HashMap<>();
  private final Engine engine;

  private FakeMaximo(Engine engine) {
    this.engine = engine;
  }

  public static void main(String[] arguments) throws IOException {
    FakeMaximo maximo = new FakeMaximo(arguments[0].equals("rhino") ? new RhinoEngine() : new NashornEngine());
    SampleData.load();
    HttpServer server = HttpServer.create(new InetSocketAddress(InetAddress.getLoopbackAddress(), Integer.parseInt(arguments[1])), 0);
    server.createContext(SCRIPT_PATH, maximo::runScript);
    server.createContext(API_KEY_SCRIPT_PATH, maximo::runScript);
    server.createContext(INSTALL_PATH, maximo::installScript);
    server.createContext("/bench/journal", (exchange) -> reply(exchange, 200, Journal.text()));
    server.createContext("/bench/reset", FakeMaximo::reset);
    server.start();
    System.out.println(server.getAddress().getPort());
    while (System.in.read() != -1) {
      // The parent process keeps this stream open while it needs the server.
    }
    server.stop(0);
  }

  private void runScript(HttpExchange exchange) throws IOException {
    boolean isApiKeyPath = exchange.getHttpContext().getPath().equals(API_KEY_SCRIPT_PATH);
    if (isApiKeyPath && !exchange.getRequestHeaders().containsKey("apikey")) {
      reply(exchange, 401, "");
      return;
    }
    Engine.Script script = scripts.get(name(exchange, exchange.getHttpContext().getPath()));
    if (script == null) {
      reply(exchange, 404, "Script is not installed");
      return;
    }
    Map<String, Object> variables = new HashMap<>();
    variables.put("request", new OslcRequest(exchange.getRequestMethod(), queryParams(exchange)));
    variables.put("requestBody", body(exchange));
    variables.put("httpMethod", exchange.getRequestMethod());
    try {
      reply(exchange, 200, script.run(variables));
    } catch (Exception | StackOverflowError error) {
      reply(exchange, 500, String.valueOf(error.getMessage()));
    }
  }

  private void installScript(HttpExchange exchange) throws IOException {
    try {
      scripts.put(name(exchange, INSTALL_PATH), engine.compile(body(exchange)));
      reply(exchange, 200, "");
    } catch (Exception error) {
      reply(exchange, 500, String.valueOf(error.getMessage()));
    }
  }

  private static void reset(HttpExchange exchange) throws IOException {
    SampleData.load();
    Journal.clear();
    reply(exchange, 200, "");
  }

  private static String name(HttpExchange exchange, String path) {
    return exchange.getRequestURI().getPath().substring(path.length()).toUpperCase();
  }

  private static String body(HttpExchange exchange) throws IOException {
    return new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8);
  }

  private static Map<String, String> queryParams(HttpExchange exchange) {
    Map<String, String> params = new HashMap<>();
    String query = exchange.getRequestURI().getRawQuery();
    if (query != null) {
      for (String pair : query.split("&")) {
        String[] parts = pair.split("=", 2);
        params.put(decode(parts[0]), parts.length > 1 ? decode(parts[1]) : "");
      }
    }
    return params;
  }

  private static String decode(String text) {
    return URLDecoder.decode(text, StandardCharsets.UTF_8);
  }

  private static void reply(HttpExchange exchange, int status, Object content) throws IOException {
    byte[] bytes = content instanceof byte[] ? (byte[]) content : String.valueOf(content == null ? "" : content).getBytes(StandardCharsets.UTF_8);
    exchange.sendResponseHeaders(status, bytes.length == 0 ? -1 : bytes.length);
    if (bytes.length > 0) {
      exchange.getResponseBody().write(bytes);
    }
    exchange.close();
  }
}
