package bench;

import java.text.ParseException;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Date;
import java.util.List;
import java.util.Map;
import java.util.function.Predicate;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import psdi.util.MXException;

/** Evaluates simple SQL conditions joined with "and". */
class Where {
  private static final String LITERAL = "'(?:[^']|'')*'|-?\\d+(?:\\.\\d+)?(?:E-?\\d+)?|\\{(?:d|ts) '[^']*'\\}";
  private static final Pattern VALUE = Pattern.compile(LITERAL);
  private static final Pattern CONDITION = Pattern.compile(
      "\\s*(\\w+)\\s*(?:(is null|is not null)|(=|<>|<=|>=|<|>|like\\b)\\s*(" + LITERAL + ")|in\\s*\\(((?:\\s*(?:" + LITERAL + ")\\s*,?)+)\\))\\s*(?:and\\s|$)",
      Pattern.CASE_INSENSITIVE);

  static Predicate<Map<String, Object>> parse(Database.Table table, String where) throws MXException {
    Predicate<Map<String, Object>> filter = (row) -> true;
    if (where == null || where.isBlank()) {
      return filter;
    }
    Matcher matcher = CONDITION.matcher(where);
    int position = 0;
    while (position < where.length() && matcher.find(position) && matcher.start() == position) {
      filter = filter.and(condition(table.column(matcher.group(1)), matcher));
      position = matcher.end();
    }
    if (position < where.length()) {
      throw new IllegalArgumentException("The fake database cannot read this condition: " + where);
    }
    return filter;
  }

  private static Predicate<Map<String, Object>> condition(Database.Column column, Matcher matcher) throws MXException {
    if (!column.persistent) {
      throw new MXException("system", "sql");
    }
    String nullCheck = matcher.group(2);
    if (nullCheck != null) {
      boolean expected = nullCheck.equalsIgnoreCase("is null");
      return (row) -> (row.get(column.name) == null) == expected;
    }
    if (matcher.group(5) != null) {
      List<Object> values = new ArrayList<>();
      Matcher value = VALUE.matcher(matcher.group(5));
      while (value.find()) {
        values.add(value(value.group()));
      }
      return (row) -> row.get(column.name) != null && values.stream().anyMatch((item) -> compare(row.get(column.name), item) == 0);
    }
    String operator = matcher.group(3).toLowerCase();
    Object expected = value(matcher.group(4));
    return (row) -> row.get(column.name) != null && matches(row.get(column.name), operator, expected);
  }

  private static boolean matches(Object actual, String operator, Object expected) {
    if (operator.equals("like")) {
      String pattern = Pattern.quote((String) expected).replace("%", "\\E.*\\Q").replace("_", "\\E.\\Q");
      return ((String) actual).matches(pattern);
    }
    int order = compare(actual, expected);
    switch (operator) {
      case "=": return order == 0;
      case "<>": return order != 0;
      case "<": return order < 0;
      case "<=": return order <= 0;
      case ">": return order > 0;
      default: return order >= 0;
    }
  }

  private static int compare(Object actual, Object expected) {
    if (actual instanceof Boolean) {
      return Double.compare((Boolean) actual ? 1 : 0, (Double) expected);
    }
    if (actual instanceof Number) {
      return Double.compare(((Number) actual).doubleValue(), (Double) expected);
    }
    if (actual instanceof Date) {
      return Long.compare(((Date) actual).getTime(), ((Date) expected).getTime());
    }
    return actual.toString().compareTo((String) expected);
  }

  private static Object value(String literal) {
    if (literal.startsWith("'")) {
      return literal.substring(1, literal.length() - 1).replace("''", "'");
    }
    if (!literal.startsWith("{")) {
      return Double.valueOf(literal);
    }
    String text = literal.substring(literal.indexOf('\'') + 1, literal.lastIndexOf('\''));
    try {
      return new SimpleDateFormat(literal.startsWith("{d ") ? "yyyy-MM-dd" : "yyyy-MM-dd HH:mm:ss").parse(text);
    } catch (ParseException error) {
      throw new IllegalArgumentException(error);
    }
  }
}
