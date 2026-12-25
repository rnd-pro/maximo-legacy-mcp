package psdi.mbo;

import bench.Database;

public class MboValueInfo {
  private final Database.Column column;
  private final boolean required;

  MboValueInfo(Database.Column column, boolean required) {
    this.column = column;
    this.required = required;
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

  public boolean isRequired() {
    return required;
  }
}
