package com.example.healthverse.controller;

import java.io.IOException;
import java.net.InetAddress;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import javax.servlet.http.HttpServlet;
import javax.servlet.http.HttpServletRequest;
import javax.servlet.http.HttpServletResponse;

public final class DemoVideoServlet extends HttpServlet {
    @Override
    protected void doGet(HttpServletRequest request, HttpServletResponse response) throws IOException {
        // The classroom clip stays with the local Tomcat installation, outside the WAR.
        Path clip = Paths.get(System.getProperty("catalina.base"), "healthverse-demo", "workspace.mp4");
        if (!InetAddress.getByName(request.getRemoteAddr()).isLoopbackAddress() || !Files.isRegularFile(clip)) {
            response.setStatus(HttpServletResponse.SC_NOT_FOUND);
            return;
        }
        response.setContentType("video/mp4");
        response.setHeader("Cache-Control", "private, no-store");
        response.setContentLengthLong(Files.size(clip));
        Files.copy(clip, response.getOutputStream());
    }
}
