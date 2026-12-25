package psdi.server;

import bench.Database;
import psdi.mbo.MboSet;
import psdi.security.UserInfo;
import psdi.util.MXException;

public class MXServer {
  private static final MXServer INSTANCE = new MXServer();

  public static MXServer getMXServer() {
    return INSTANCE;
  }

  public String[] getMXServerVersion() {
    return new String[] {"Fake Maximo 7.6.1.2"};
  }

  public MboSet getMboSet(String name, UserInfo user) throws MXException {
    return new MboSet(Database.table(name));
  }
}
