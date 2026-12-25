package psdi.mbo;

import bench.Database;
import java.util.Iterator;

public class MboSetInfo {
  private final Database.Table table;

  MboSetInfo(Database.Table table) {
    this.table = table;
  }

  public String getObjectName() {
    return table.name;
  }

  public String getDescription() {
    return table.description;
  }

  public String getUniqueIDName() {
    return table.uniqueId;
  }

  public String[] getKeyAttributes() {
    return table.keys.toArray(new String[0]);
  }

  public MboValueInfo getMboValueInfo(String attribute) {
    Database.Column column = table.columns.get(attribute.toUpperCase());
    return column == null ? null : toInfo(column);
  }

  public Iterator<MboValueInfo> getAttributes() {
    return table.columns.values().stream().map(this::toInfo).iterator();
  }

  public Iterator<RelationInfo> getRelationsInfo() {
    return table.relationships.entrySet().stream()
        .map((entry) -> new RelationInfo(entry.getKey(), entry.getValue().child.name))
        .iterator();
  }

  private MboValueInfo toInfo(Database.Column column) {
    return new MboValueInfo(column, table.required.contains(column.name));
  }
}
