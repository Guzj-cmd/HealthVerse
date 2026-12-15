import java.io.*;
import javax.servlet.ServletException;
import org.apache.catalina.*;
import org.apache.catalina.startup.Tomcat;
import org.apache.catalina.valves.ValveBase;
import org.apache.catalina.connector.*;

public final class LocalServer {
    public static void main(String[] args) throws Exception {
        BufferedReader input = new BufferedReader(new InputStreamReader(System.in,"UTF-8"));
        String token = input.readLine();
        if (token == null || token.length() < 32) throw new IllegalStateException();
        Tomcat server = new Tomcat();
        server.setBaseDir(args[0]);
        server.setPort(49183);
        server.setHostname("127.0.0.1");
        Connector connector = server.getConnector();
        connector.setProperty("address","127.0.0.1");
        connector.setProperty("maxThreads","32");
        server.getHost().setAutoDeploy(false);
        server.getEngine().getPipeline().addValve(new ValveBase(true) {
            @Override public void invoke(Request req, Response res) throws IOException,ServletException {
                if (!token.equals(req.getHeader("X-HV-Desktop")) || !"127.0.0.1".equals(req.getServerName())) {
                    res.setStatus(403);
                    return;
                }
                res.setHeader("Cache-Control", "no-store");
                res.setHeader("X-Frame-Options", "DENY");
                getNext().invoke(req,res);
            }
        });
        Context ctx=server.addWebapp("/HealthVerse_Submission",new File(args[1]).getCanonicalPath());
        org.apache.tomcat.util.scan.StandardJarScanner scanner=new org.apache.tomcat.util.scan.StandardJarScanner();
        scanner.setScanClassPath(false);
        scanner.setScanManifest(false);
        ctx.setJarScanner(scanner);
        try {
            server.start();
            if(connector.getLocalPort()!=49183 || !ctx.getState().isAvailable()) throw new IOException("Local service unavailable");
            System.out.println("HV_READY");
            System.out.flush();
            // Closing the parent's pipe also stops the server after an abnormal exit.
            input.readLine();
        } finally {
            server.stop();
            server.destroy();
        }
    }
}
