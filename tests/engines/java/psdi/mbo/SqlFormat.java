package psdi.mbo;

import bench.Database;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.HashMap;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import psdi.security.UserInfo;
import psdi.util.MXException;

public class SqlFormat {
  private static final Pattern PARAMETER = Pattern.compile(":(\\d+)");
  private final Map<Integer, String> literals = new HashMap<>();
  private final String statement;

  public SqlFormat(UserInfo user, String statement) {
    this.statement = statement;
  }

  public void setObject(int position, String table, String column, String value) throws MXException {
    boolean upper = Database.table(table).column(column).maxType.equals("UPPER");
    literals.put(position, "'" + (upper ? value.toUpperCase() : value).replace("'", "''") + "'");
  }

  public void setLong(int position, long value) {
    literals.put(position, String.valueOf(value));
  }

  public void setDouble(int position, double value) {
    literals.put(position, String.valueOf(value));
  }

  public void setBoolean(int position, boolean value) {
    literals.put(position, value ? "1" : "0");
  }

  public void setDate(int position, Date value) {
    literals.put(position, new SimpleDateFormat("{'d' ''yyyy-MM-dd''}").format(value));
  }

  public void setTimestamp(int position, Date value) {
    literals.put(position, new SimpleDateFormat("{'ts' ''yyyy-MM-dd HH:mm:ss''}").format(value));
  }

  public String format() {
    Matcher matcher = PARAMETER.matcher(statement);
    return matcher.replaceAll((match) -> {
      String literal = literals.get(Integer.valueOf(match.group(1)));
      if (literal == null) {
        throw new IllegalStateException("Parameter " + match.group() + " has no value");
      }
      return Matcher.quoteReplacement(literal);
    });
  }
}
