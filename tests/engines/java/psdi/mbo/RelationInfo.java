package psdi.mbo;

public class RelationInfo {
  private final String name;
  private final String dest;

  RelationInfo(String name, String dest) {
    this.name = name;
    this.dest = dest;
  }

  public String getName() {
    return name;
  }

  public String getDest() {
    return dest;
  }
}
