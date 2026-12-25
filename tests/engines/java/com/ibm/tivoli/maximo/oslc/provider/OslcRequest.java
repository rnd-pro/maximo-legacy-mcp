package com.ibm.tivoli.maximo.oslc.provider;

import java.util.Map;
import psdi.security.UserInfo;

public class OslcRequest {
  private final String httpMethod;
  private final Map<String, String> queryParams;

  public OslcRequest(String httpMethod, Map<String, String> queryParams) {
    this.httpMethod = httpMethod;
    this.queryParams = queryParams;
  }

  public String getHttpMethod() {
    return httpMethod;
  }

  public String getQueryParam(String name) {
    return queryParams.get(name);
  }

  public UserInfo getUserInfo() {
    return new UserInfo();
  }
}
