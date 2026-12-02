<%@ page contentType="application/json; charset=UTF-8" pageEncoding="UTF-8" trimDirectiveWhitespaces="true" %><%@ page import="java.net.*,java.io.*" %><%
response.setHeader("Cache-Control","no-store");
String method=request.getMethod(),id=request.getParameter("id"),audio=request.getParameter("audio");
if(!method.equals("POST")&&!method.equals("GET")){response.setStatus(405);out.print("{\"error\":\"method\"}");return;}
if(method.equals("GET")&&(id==null||!id.matches("[0-9a-f]{64}"))){response.setStatus(400);out.print("{\"error\":\"id\"}");return;}
HttpURLConnection conn=null;
try{
 String route=method.equals("POST")?"/jobs":("1".equals(audio)?"/audio":"/jobs")+"?id="+id;
 conn=(HttpURLConnection)new URL("http://127.0.0.1:8796"+route).openConnection();conn.setConnectTimeout(2000);conn.setReadTimeout(5000);conn.setRequestMethod(method);
 if(method.equals("POST")){
  conn.setDoOutput(true);conn.setRequestProperty("Content-Type","application/json; charset=UTF-8");
  ByteArrayOutputStream body=new ByteArrayOutputStream();byte[] chunk=new byte[2048];int n;
  while((n=request.getInputStream().read(chunk))!=-1){body.write(chunk,0,n);if(body.size()>10000){response.setStatus(413);out.print("{\"error\":\"too long\"}");return;}}
  try(OutputStream os=conn.getOutputStream()){os.write(body.toByteArray());}
 }
 int code=conn.getResponseCode();response.setStatus(code);response.setContentType(conn.getContentType());
 InputStream input=code>=400?conn.getErrorStream():conn.getInputStream();
 if(input!=null){byte[] bytes=new byte[8192];int n;
  if("1".equals(audio)&&code==200){out.clear();out=pageContext.pushBody();try(OutputStream os=response.getOutputStream()){while((n=input.read(bytes))!=-1)os.write(bytes,0,n);}}
  else{ByteArrayOutputStream body=new ByteArrayOutputStream();while((n=input.read(bytes))!=-1)body.write(bytes,0,n);out.print(new String(body.toByteArray(),"UTF-8"));}input.close();
 }
}catch(Exception e){response.setStatus(503);out.print("{\"state\":\"error\",\"error\":\"本机童声服务尚未启动\"}");}finally{if(conn!=null)conn.disconnect();}
%>
