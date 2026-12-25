package bench;

import java.util.Date;
import java.util.GregorianCalendar;
import java.util.List;
import java.util.Set;

class SampleData {
  private static final long DAY = 86400000L;

  static void load() {
    Database.clear();
    loadItems();
    loadMaintenance();
    loadSystem();
  }

  /** Covers every attribute type and enough records to test limits. */
  private static void loadItems() {
    Database.Table item = Database.create("ITEM", "Items", "ITEMID",
        column("ITEMID", "BIGINT", "Unique ID"),
        column("ITEMNUM", "UPPER", "Item"),
        column("DESCRIPTION", "ALN", "Description"),
        column("STATUS", "UPPER", "Status"),
        column("STATUSDATE", "DATETIME", "Status Date"),
        column("EXPIRES", "DATE", "Expiration Date"),
        column("OPENS", "TIME", "Opening Time"),
        column("ROTATING", "YORN", "Rotating?"),
        column("PRICE", "DECIMAL", "Price"),
        column("SECRET", "CRYPTO", "Secret"),
        new Database.Column("DESCRIPTION_LONGDESCRIPTION", "LONGALN", "Details", false));
    Database.Table itemSpec = Database.create("ITEMSPEC", "Item specifications", null,
        column("ITEMNUM", "UPPER", "Item"),
        column("ASSETATTRID", "UPPER", "Attribute"),
        column("ALNVALUE", "ALN", "Alphanumeric Value"));
    Database.Table image = Database.create("IMGLIB", "Images", null,
        column("REFOBJECTID", "BIGINT", "Object ID"),
        column("IMAGENAME", "ALN", "Image Name"),
        column("IMAGE", "BLOB", "Image"));
    item.relate("ITEMSPEC", itemSpec, "ITEMNUM", "ITEMNUM");
    item.relate("IMGLIB", image, "ITEMID", "REFOBJECTID");
    item.relate("SAMESTATUS", item, "STATUS", "STATUS");
    item.insert(1L, "ITEM-1", "Pump 1", "PENDING", new Date(DAY), date(2027, 1, 15), new GregorianCalendar(1970, 0, 1, 8, 30).getTime(), true, 12.5, "secret", "Long text");
    for (long id = 2; id <= 1000; id++) {
      item.insert(id, "ITEM-" + id, "Pump " + id, id % 2 == 0 ? "ACTIVE" : "PENDING", new Date(id * DAY), null, null, false, null, null, null);
    }
    itemSpec.insert("ITEM-1", "COLOR", "Красный");
    itemSpec.insert("ITEM-1", "SIZE", null);
    itemSpec.insert("ITEM-2", "COLOR", "O'Neil blue");
    image.insert(1L, "pump.png", new byte[] {1, 2, 3});
  }

  /** A small fictional plant for trying the server with an agent. */
  private static void loadMaintenance() {
    Database.Table workOrder = Database.create("WORKORDER", "Work orders", "WORKORDERID",
        column("WORKORDERID", "BIGINT", "Unique ID"),
        column("WONUM", "UPPER", "Work Order"),
        column("DESCRIPTION", "ALN", "Description"),
        column("STATUS", "UPPER", "Status"),
        column("WOPRIORITY", "INTEGER", "Priority"),
        column("WORKTYPE", "UPPER", "Work Type"),
        column("ASSETNUM", "UPPER", "Asset"),
        column("REPORTDATE", "DATETIME", "Reported Date"),
        column("ACTLABHRS", "DURATION", "Actual Labor Hours"));
    Database.Table asset = Database.create("ASSET", "Assets", "ASSETUID",
        column("ASSETUID", "BIGINT", "Unique ID"),
        column("ASSETNUM", "UPPER", "Asset"),
        column("DESCRIPTION", "ALN", "Description"),
        column("LOCATION", "UPPER", "Location"),
        column("STATUS", "UPPER", "Status"));
    Database.Table workLog = Database.create("WORKLOG", "Work logs", "WORKLOGID",
        column("WORKLOGID", "BIGINT", "Unique ID"),
        column("RECORDKEY", "UPPER", "Record"),
        column("LOGTYPE", "UPPER", "Type"),
        column("DESCRIPTION", "ALN", "Summary"),
        column("CREATEDATE", "DATETIME", "Date"));
    workOrder.autoKey("WONUM");
    workOrder.required = Set.of("WONUM");
    asset.keys = List.of("ASSETNUM");
    workLog.required = Set.of("DESCRIPTION");
    workOrder.relate("ASSET", asset, "ASSETNUM", "ASSETNUM");
    workOrder.relate("WORKLOG", workLog, "WONUM", "RECORDKEY");
    asset.relate("ALLWO", workOrder, "ASSETNUM", "ASSETNUM");
    asset.insert(1L, "P-101", "Cooling water pump", "BOILER-2", "OPERATING");
    asset.insert(2L, "C-205", "Air compressor", "WORKSHOP", "OPERATING");
    asset.insert(3L, "F-310", "Exhaust fan", "ROOF-EAST", "DOWN");
    workOrder.insert(1L, "1001", "Replace pump seal", "COMP", 2L, "CM", "P-101", date(2026, 9, 3), 6.5);
    workOrder.insert(2L, "1002", "Monthly compressor inspection", "COMP", 4L, "PM", "C-205", date(2026, 10, 1), 1.0);
    workOrder.insert(3L, "1003", "Pump vibration above limit", "APPR", 1L, "CM", "P-101", date(2026, 11, 12), 2.25);
    workOrder.insert(4L, "1004", "Fan bearing noise", "INPRG", 1L, "CM", "F-310", date(2026, 12, 2), 4.0);
    workOrder.insert(5L, "1005", "Fan motor does not start", "APPR", 1L, "EM", "F-310", date(2026, 12, 18), 0.0);
    workOrder.insert(6L, "1006", "Replace compressor filter", "APPR", 3L, "PM", "C-205", date(2026, 12, 20), 0.0);
    workOrder.insert(7L, "1007", "Paint pump housing", "WAPPR", 5L, "CM", "P-101", date(2026, 12, 21), 0.0);
  }

  /** System objects that every Maximo has. */
  private static void loadSystem() {
    Database.Table script = Database.create("AUTOSCRIPT", "Automation scripts", "AUTOSCRIPTID",
        column("AUTOSCRIPTID", "BIGINT", "Unique ID"),
        column("AUTOSCRIPT", "UPPER", "Script"),
        column("ACTIVE", "YORN", "Active?"),
        column("CREATEDDATE", "DATETIME", "Created Date"),
        column("STATUSDATE", "DATETIME", "Status Date"));
    script.insert(1L, "MCPREAD", true, new Date(20000 * DAY + 123), null);
    Database.Table attributes = Database.create("MAXATTRIBUTE", "Object attributes", null,
        column("OBJECTNAME", "UPPER", "Object"),
        column("ATTRIBUTENAME", "UPPER", "Attribute"));
    Database.Table objects = Database.create("MAXOBJECT", "Maximo objects", null,
        column("OBJECTNAME", "UPPER", "Object"),
        column("DESCRIPTION", "ALN", "Description"));
    objects.relate("ATTRIBUTES", attributes, "OBJECTNAME", "OBJECTNAME");
    for (Database.Table table : Database.tables()) {
      objects.insert(table.name, table.description);
      table.columns.keySet().forEach((name) -> attributes.insert(table.name, name));
    }
  }

  private static Database.Column column(String name, String maxType, String title) {
    return new Database.Column(name, maxType, title, true);
  }

  private static Date date(int year, int month, int day) {
    return new GregorianCalendar(year, month - 1, day).getTime();
  }
}
