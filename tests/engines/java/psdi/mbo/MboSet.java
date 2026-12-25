package psdi.mbo;

import bench.Database;
import bench.Journal;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import psdi.util.MXException;

public class MboSet {
  final Database.Table table;
  private final String linkColumn;
  private final Object linkValue;
  private String where;
  private String orderBy;
  private List<Mbo> mbos;

  public MboSet(Database.Table table) {
    this(table, null, null);
  }

  MboSet(Database.Table table, String linkColumn, Object linkValue) {
    this.table = table;
    this.linkColumn = linkColumn;
    this.linkValue = linkValue;
    Journal.add("open", table.name, "");
  }

  public MboSetInfo getMboSetInfo() {
    return new MboSetInfo(table);
  }

  public void setWhere(String whereClause) {
    where = whereClause;
    Journal.add("where", table.name, whereClause);
  }

  public void setOrderBy(String orderByClause) {
    orderBy = orderByClause;
    Journal.add("order", table.name, orderByClause);
  }

  public void reset() {
    mbos = null;
  }

  public Mbo getMbo(int position) throws MXException {
    if (position < 0 || position >= load().size()) {
      return null;
    }
    Journal.add("fetch", table.name, String.valueOf(position));
    return mbos.get(position);
  }

  public int count() throws MXException {
    return load().size();
  }

  public Mbo add() throws MXException {
    return add(0);
  }

  public Mbo addAtEnd() throws MXException {
    return add(load().size());
  }

  private Mbo add(int position) throws MXException {
    Mbo mbo = new Mbo(this, table.newRow(), true);
    if (linkColumn != null) {
      mbo.values.put(linkColumn, linkValue);
    }
    load().add(position, mbo);
    return mbo;
  }

  public void deleteAll() throws MXException {
    for (Mbo mbo : load()) {
      mbo.toBeDeleted = true;
    }
  }

  public void save() throws MXException {
    validate();
    int[] changes = new int[3];
    saveChanges(changes);
    Journal.add("save", table.name, "inserted=" + changes[0] + " updated=" + changes[1] + " deleted=" + changes[2]);
  }

  public void close() {
    mbos = null;
    Journal.add("close", table.name, "");
  }

  private List<Mbo> load() throws MXException {
    if (mbos == null) {
      mbos = new ArrayList<>();
      for (Map<String, Object> row : table.select(where, orderBy, linkColumn, linkValue)) {
        mbos.add(new Mbo(this, row, false));
      }
    }
    return mbos;
  }

  /** Maximo validates everything before it writes, and rolls back if a write fails. */
  private void validate() throws MXException {
    if (mbos == null) {
      return;
    }
    for (Mbo mbo : mbos) {
      mbo.validate();
      for (MboSet related : mbo.related.values()) {
        related.validate();
      }
    }
  }

  private void saveChanges(int[] changes) throws MXException {
    if (mbos == null) {
      return;
    }
    for (Mbo mbo : mbos) {
      if (mbo.toBeDeleted) {
        table.rows.remove(mbo.stored);
        changes[2]++;
      } else if (mbo.toBeAdded) {
        table.rows.add(mbo.stored);
        mbo.store();
        changes[0]++;
      } else if (mbo.modified) {
        mbo.store();
        changes[1]++;
      }
      for (MboSet related : mbo.related.values()) {
        related.saveChanges(changes);
      }
    }
    mbos.removeIf((mbo) -> mbo.toBeDeleted);
  }
}
