package bench;

import java.util.ArrayList;
import java.util.List;

public class Journal {
  private static final List<String> ENTRIES = new ArrayList<>();

  public static void add(String event, String object, String detail) {
    ENTRIES.add(event + "\t" + object + "\t" + detail.replaceAll("\\s+", " "));
  }

  static void clear() {
    ENTRIES.clear();
  }

  static String text() {
    return String.join("\n", ENTRIES);
  }
}
