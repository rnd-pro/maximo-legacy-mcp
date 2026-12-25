package psdi.mbo;

import bench.Database;

public class MboValueInfo {
  private final Database.Column column;

  MboValueInfo(Database.Column column) {
    this.column = column;
  }

  public String getAttributeName() {
    return column.name;
  }

  public String getTitle() {
    return column.title;
  }

  public String getEntityColumnName() {
    return column.name;
  }

  public String getMaxType() {
    return column.maxType;
  }

  public boolean isPersistent() {
    return column.persistent;
  }
}
