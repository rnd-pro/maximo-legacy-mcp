package psdi.util;

public class MXException extends Exception {
  public MXException(String group, String key) {
    super(group + "#" + key);
  }
}
