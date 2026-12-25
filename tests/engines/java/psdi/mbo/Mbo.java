package psdi.mbo;

import bench.Database;
import bench.Journal;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.HashMap;
import java.util.Map;
import java.util.TimeZone;
import psdi.util.MXException;

public class Mbo {
  final Map<String, Object> stored;
  final Map<String, Object> values;
  final Map<String, MboSet> related = new HashMap<>();
  boolean toBeAdded;
  boolean toBeDeleted;
  boolean modified;
  private final MboSet set;

  Mbo(MboSet set, Map<String, Object> stored, boolean toBeAdded) {
    this.set = set;
    this.stored = stored;
    this.values = new HashMap<>(stored);
    this.toBeAdded = toBeAdded;
  }

  void store() {
    stored.putAll(values);
    toBeAdded = false;
    modified = false;
  }

  public MboSet getMboSet(String relationship) throws MXException {
    String key = relationship.toUpperCase();
    if (!related.containsKey(key)) {
      Database.Relationship link = set.table.relationship(key);
      related.put(key, new MboSet(link.child, link.childColumn, values.get(link.parentColumn)));
    }
    return related.get(key);
  }

  public void delete() {
    toBeDeleted = true;
  }

  void validate() throws MXException {
    if (toBeDeleted || !(toBeAdded || modified)) {
      return;
    }
    for (String name : set.table.required) {
      if (values.get(name) == null) {
        throw new MXException("system", "null");
      }
    }
  }

  public boolean isNull(String attribute) throws MXException {
    return value(attribute) == null;
  }

  public String getString(String attribute) throws MXException {
    Object value = value(attribute);
    if (value == null) {
      return "";
    }
    if (value instanceof Date) {
      SimpleDateFormat format = new SimpleDateFormat("yyyy-MM-dd HH:mm:ss");
      format.setTimeZone(TimeZone.getTimeZone("UTC"));
      return format.format((Date) value);
    }
    return value.toString();
  }

  public long getLong(String attribute) throws MXException {
    return number(attribute).longValue();
  }

  public int getInt(String attribute) throws MXException {
    return number(attribute).intValue();
  }

  public double getDouble(String attribute) throws MXException {
    return number(attribute).doubleValue();
  }

  public boolean getBoolean(String attribute) throws MXException {
    return Boolean.TRUE.equals(value(attribute));
  }

  public Date getDate(String attribute) throws MXException {
    return (Date) value(attribute);
  }

  public byte[] getBytes(String attribute) throws MXException {
    return (byte[]) value(attribute);
  }

  public void setValueNull(String attribute) throws MXException {
    set(attribute, null, "null");
  }

  public void setValue(String attribute, String value) throws MXException {
    set(attribute, value, "String");
  }

  public void setValue(String attribute, boolean value) throws MXException {
    set(attribute, value, "boolean");
  }

  public void setValue(String attribute, byte value) throws MXException {
    set(attribute, value, "byte");
  }

  public void setValue(String attribute, short value) throws MXException {
    set(attribute, value, "short");
  }

  public void setValue(String attribute, int value) throws MXException {
    set(attribute, value, "int");
  }

  public void setValue(String attribute, long value) throws MXException {
    set(attribute, value, "long");
  }

  public void setValue(String attribute, float value) throws MXException {
    set(attribute, value, "float");
  }

  public void setValue(String attribute, double value) throws MXException {
    set(attribute, value, "double");
  }

  public void setValue(String attribute, byte[] value) throws MXException {
    set(attribute, value, "byte[]");
  }

  public void setValue(String attribute, Date value) throws MXException {
    set(attribute, value, "Date");
  }

  public void setValue(String attribute, Mbo source) {
    throw new UnsupportedOperationException("setValue(String, Mbo)");
  }

  public void setValue(String attribute, MboSet source) {
    throw new UnsupportedOperationException("setValue(String, MboSet)");
  }

  private Object value(String attribute) throws MXException {
    return values.get(set.table.column(attribute).name);
  }

  private Number number(String attribute) throws MXException {
    Object value = value(attribute);
    return value == null ? 0 : (Number) value;
  }

  private void set(String attribute, Object value, String type) throws MXException {
    Database.Column column = set.table.column(attribute);
    values.put(column.name, column.convert(value));
    modified = true;
    Journal.add("set", set.table.name, column.name + " " + type);
  }
}
