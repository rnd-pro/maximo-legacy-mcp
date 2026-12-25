package bench;

import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.Date;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Predicate;
import psdi.util.MXException;

public class Database {
  private static final Map<String, Table> TABLES = new LinkedHashMap<>();
  private static final Map<String, Class<?>> JAVA_TYPES = Map.of(
      "BIGINT", Long.class,
      "INTEGER", Long.class,
      "DECIMAL", Double.class,
      "DURATION", Double.class,
      "YORN", Boolean.class,
      "DATE", Date.class,
      "DATETIME", Date.class,
      "TIME", Date.class,
      "BLOB", byte[].class);

  public static Table table(String name) throws MXException {
    Table table = TABLES.get(name.toUpperCase());
    if (table == null) {
      throw new MXException("system", "unknownobject");
    }
    return table;
  }

  static Collection<Table> tables() {
    return List.copyOf(TABLES.values());
  }

  static Table create(String name, String description, String uniqueId, Column... columns) {
    Table table = new Table(name, description, uniqueId, columns);
    TABLES.put(name, table);
    return table;
  }

  static void clear() {
    TABLES.clear();
  }

  public static class Column {
    public final String name;
    public final String maxType;
    public final String title;
    public final boolean persistent;

    Column(String name, String maxType, String title, boolean persistent) {
      this.name = name;
      this.maxType = maxType;
      this.title = title;
      this.persistent = persistent;
    }

    public Object convert(Object value) {
      Class<?> type = JAVA_TYPES.getOrDefault(maxType, String.class);
      if (value == null || type.isInstance(value)) {
        return value;
      }
      if (type == Long.class && value instanceof Number) {
        return ((Number) value).longValue();
      }
      if (type == Double.class && value instanceof Number) {
        return ((Number) value).doubleValue();
      }
      if (type == String.class) {
        return value.toString();
      }
      throw new IllegalArgumentException(name + " does not accept " + value.getClass().getSimpleName());
    }
  }

  public static class Relationship {
    public final Table child;
    public final String parentColumn;
    public final String childColumn;

    Relationship(Table child, String parentColumn, String childColumn) {
      this.child = child;
      this.parentColumn = parentColumn;
      this.childColumn = childColumn;
    }
  }

  public static class Table {
    public final String name;
    public final String description;
    public final String uniqueId;
    public final Map<String, Column> columns = new LinkedHashMap<>();
    public final List<Map<String, Object>> rows = new ArrayList<>();
    public final Map<String, Relationship> relationships = new LinkedHashMap<>();
    public List<String> keys = List.of();
    public Set<String> required = Set.of();
    private String autoKey;

    Table(String name, String description, String uniqueId, Column... columns) {
      this.name = name;
      this.description = description;
      this.uniqueId = uniqueId;
      for (Column column : columns) {
        this.columns.put(column.name, column);
      }
    }

    void insert(Object... values) {
      Map<String, Object> row = emptyRow();
      int index = 0;
      for (String column : columns.keySet()) {
        row.put(column, values[index++]);
      }
      rows.add(row);
    }

    void relate(String relationship, Table child, String parentColumn, String childColumn) {
      relationships.put(relationship, new Relationship(child, parentColumn, childColumn));
    }

    /** Fills the unique ID, and the next number where Maximo uses automatic keys. */
    public Map<String, Object> newRow() {
      Map<String, Object> row = emptyRow();
      if (uniqueId != null) {
        row.put(uniqueId, nextNumber(uniqueId));
      }
      if (autoKey != null) {
        row.put(autoKey, String.valueOf(nextNumber(autoKey)));
      }
      return row;
    }

    void autoKey(String column) {
      autoKey = column;
      keys = List.of(column);
    }

    private long nextNumber(String column) {
      return rows.stream().mapToLong((row) -> Long.parseLong(row.get(column).toString())).max().orElse(0) + 1;
    }

    public Relationship relationship(String relationship) throws MXException {
      if (!relationships.containsKey(relationship)) {
        throw new MXException("system", "unknownrelationship");
      }
      return relationships.get(relationship);
    }

    public Map<String, Object> emptyRow() {
      Map<String, Object> row = new LinkedHashMap<>();
      for (String column : columns.keySet()) {
        row.put(column, null);
      }
      return row;
    }

    public Column column(String attribute) throws MXException {
      Column column = columns.get(attribute.toUpperCase());
      if (column == null) {
        throw new MXException("system", "unknownattribute");
      }
      return column;
    }

    public List<Map<String, Object>> select(String where, String orderBy, String linkColumn, Object linkValue) throws MXException {
      Predicate<Map<String, Object>> filter = Where.parse(this, where);
      List<Map<String, Object>> selected = new ArrayList<>();
      for (Map<String, Object> row : rows) {
        boolean linked = linkColumn == null || (linkValue != null && linkValue.equals(row.get(linkColumn)));
        if (linked && filter.test(row)) {
          selected.add(row);
        }
      }
      if (orderBy != null) {
        selected.sort(comparator(orderBy));
      }
      return selected;
    }

    private Comparator<Map<String, Object>> comparator(String orderBy) throws MXException {
      Comparator<Map<String, Object>> comparator = (left, right) -> 0;
      for (String part : orderBy.split(",")) {
        String[] words = part.trim().split(" ");
        String name = column(words[0]).name;
        Comparator<Map<String, Object>> next = (left, right) -> compareValues(left.get(name), right.get(name));
        comparator = comparator.thenComparing(words[1].equals("desc") ? next.reversed() : next);
      }
      return comparator;
    }

    @SuppressWarnings("unchecked")
    private static int compareValues(Object left, Object right) {
      if (left == null || right == null) {
        return Boolean.compare(left == null, right == null);
      }
      return ((Comparable<Object>) left).compareTo(right);
    }
  }
}
