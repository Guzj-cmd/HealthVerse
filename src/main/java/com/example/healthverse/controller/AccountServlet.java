package com.example.healthverse.controller;

import com.google.gson.Gson;
import javax.crypto.SecretKeyFactory;
import javax.crypto.spec.PBEKeySpec;
import javax.servlet.http.*;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.nio.file.*;
import java.security.*;
import java.time.*;
import java.util.*;

/** Single Tomcat instance. Only daily counters and opt-in nicknames are used for the board. */
public final class AccountServlet extends HttpServlet {
    private static final Gson JSON = new Gson();
    private static final SecureRandom RANDOM = new SecureRandom();
    private static final int ITERATIONS = 600000;
    private final Path dir = Paths.get(System.getProperty("catalina.base"),"healthverse-data","members");
    private final Map<String,Deque<Long>> attempts = new HashMap<>();

    private static class Member {
        String id, name, salt, passwordHash, day;
        boolean joined, steady, lesson;
        int iterations, breaks;
        long liveMs, lastSample, restingSince, lessonSince;
        int score() {return (int)Math.round(Math.min(60,liveMs/20000.0))+10*Math.min(4,breaks)+(steady?10:0)+(lesson?10:0);}
    }
    private static String key(String name) throws GeneralSecurityException {
        byte[] bytes=MessageDigest.getInstance("SHA-256").digest(name.toLowerCase(Locale.ROOT).getBytes(StandardCharsets.UTF_8));
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }
    private static byte[] derive(String password, Member m) throws GeneralSecurityException {
        PBEKeySpec spec=new PBEKeySpec(password.toCharArray(),Base64.getDecoder().decode(m.salt),m.iterations,256);
        try { return SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(spec).getEncoded(); }
        finally {spec.clearPassword();}
    }
    private static Member fresh(String name) {
        Member m=new Member();
        m.name=name;
        m.id=UUID.randomUUID().toString();
        byte[] salt=new byte[16];RANDOM.nextBytes(salt);
        m.salt=Base64.getEncoder().encodeToString(salt);
        m.iterations=ITERATIONS;
        return m;
    }
    private Member read(Path path) throws IOException {
        if(!Files.exists(path))return null;
        try(Reader reader=Files.newBufferedReader(path,StandardCharsets.UTF_8)){
            return JSON.fromJson(reader,Member.class);
        }
    }
    private void save(Path target,Member m) throws IOException {
        Files.createDirectories(dir);
        Path tmp=Files.createTempFile(dir,"hv-",".tmp");
        try{
            Files.write(tmp,JSON.toJson(m).getBytes(StandardCharsets.UTF_8));
            Files.move(tmp,target,StandardCopyOption.REPLACE_EXISTING,StandardCopyOption.ATOMIC_MOVE);
        }finally{Files.deleteIfExists(tmp);}
    }
    private synchronized boolean permit(String ip,long now){
        attempts.values().removeIf(q->q.isEmpty()||q.peekLast()<now-60000);
        Deque<Long> queue=attempts.computeIfAbsent(ip,k->new ArrayDeque<>());
        while(!queue.isEmpty()&&queue.peekFirst()<now-60000)queue.removeFirst();
        if(queue.size()>=15)return false;
        queue.addLast(now);return true;
    }
    private static void fail(HttpServletResponse res,int status,String message)throws IOException{
        res.setStatus(status);res.getWriter().print(JSON.toJson(Collections.singletonMap("error",message)));
    }
    private static String field(HttpServletRequest req,String name){
        return Optional.ofNullable(req.getParameter(name)).orElse("");
    }
    protected void doPost(HttpServletRequest req,HttpServletResponse res)throws IOException{
        req.setCharacterEncoding("UTF-8");
        res.setContentType("application/json;charset=UTF-8");
        res.setHeader("Cache-Control","no-store");
        res.setHeader("X-Content-Type-Options","nosniff");
        HttpSession session=req.getSession(false);
        String token=req.getHeader("X-HV-Token");
        if(session==null || token==null || !token.equals(session.getAttribute("hvToken"))){
            fail(res,403,"登录状态已变化，请刷新页面。");return;
        }
        String action=field(req,"action");
        long now=System.currentTimeMillis();
        try{
            if(action.equals("logout")){
                session.invalidate();res.getWriter().print("{}");return;
            }
            if(action.equals("register")||action.equals("login")){
                if(session.getAttribute("hvId")!=null){fail(res,409,"请先退出当前账号。");return;}
                String name=field(req,"name").trim(), password=field(req,"password");
                if(!name.matches("[一-龥A-Za-z0-9_-]{2,16}")||password.length()<8||password.length()>128||password.trim().isEmpty()){
                    fail(res,400,"昵称需 2–16 个中英文、数字、下划线或短横线，密码需 8–128 位。");return;
                }
                if(!permit(req.getRemoteAddr(),now)){fail(res,429,"操作太频繁，请稍后再试。");return;}
                String key=key(name);
                Path file=dir.resolve(key+".json");
                Member existing=read(file);
                Member m=existing==null?fresh(name):existing;
                byte[] digest=derive(password,m);
                if(action.equals("register")){
                    synchronized(this){
                        if(Files.exists(file)){fail(res,409,"这个昵称已经有人用了。");return;}
                        m.passwordHash=Base64.getEncoder().encodeToString(digest);
                        m.joined="yes".equals(field(req,"join"));
                        save(file,m);
                    }
                }else if(existing==null||!MessageDigest.isEqual(digest,Base64.getDecoder().decode(m.passwordHash))){
                    fail(res,401,"昵称或密码不正确。");return;
                }
                req.changeSessionId();
                session.setAttribute("hvToken",UUID.randomUUID().toString());
                session.setAttribute("hvId",m.id);session.setAttribute("hvKey",key);
                res.getWriter().print("{}");return;
            }
            String key=(String)session.getAttribute("hvKey");
            if(key==null){fail(res,401,"请先登录。");return;}
            String day=LocalDate.now(ZoneId.of("Asia/Shanghai")).toString();
            synchronized(this){
                Path file=dir.resolve(key+".json");
                Member m=read(file);
                if(m==null||!m.id.equals(session.getAttribute("hvId"))){fail(res,401,"请重新登录。");return;}
                if(!day.equals(m.day)){
                    m.day=day;m.liveMs=0;m.breaks=0;m.lastSample=0;
                    m.lessonSince=0;m.steady=false;m.lesson=false;m.restingSince=0;
                }
                if(!m.joined && !Arrays.asList("board","join","leave").contains(action)){
                    fail(res,403,"请先加入同学榜。");return;
                }
                switch(action){
                    case "join": m.joined=true;break;
                    case "leave": m.joined=false;m.lastSample=m.restingSince=m.lessonSince=0;break;
                    case "board":break;
                    case "lessonStart":
                        if(!m.lesson)m.lessonSince=now;
                        break;
                    case "lessonFinish":
                        if(!m.lesson && (m.lessonSince==0 || now-m.lessonSince<23000)){
                            fail(res,409,"请从头看完一次示范。");return;
                        }
                        m.lesson=true;m.lessonSince=0;break;
                    case "camera":
                        // Bound each sample by both elapsed server time and the heartbeat interval.
                        long delta=Long.parseLong(field(req,"ms"));
                        long elapsed=now-m.lastSample;
                        if(delta<0||delta>15000){fail(res,400,"观测时间无效。");return;}
                        if(elapsed>0 && elapsed<=25000 && m.restingSince==0){
                            m.liveMs=Math.min(1200000,m.liveMs+Math.min(elapsed,delta));
                            if(delta>0 && m.liveMs>=5000 && "yes".equals(field(req,"stable")))m.steady=true;
                        }
                        m.lastSample=now;
                        break;
                    case "restStart":m.restingSince=now;m.lastSample=0;break;
                    case "restCancel":m.restingSince=0;break;
                    case "restFinish":
                        long length=now-m.restingSince;
                        if(m.restingSince==0||length<119000||length>3600000){
                            fail(res,409,"本次休息未满 2 分钟或计时已失效。");return;
                        }
                        m.restingSince=0;m.breaks=Math.min(m.breaks+1,4);break;
                    default:fail(res,400,"未知操作。");return;
                }
                if(!action.equals("board"))save(file,m);
                Map<String,Object> data=new LinkedHashMap<>();
                data.put("name",m.name);data.put("joined",m.joined);data.put("score",m.score());
                data.put("liveMs",m.liveMs);data.put("breaks",m.breaks);
                data.put("steady",m.steady);data.put("lesson",m.lesson);
                if(action.equals("board")){
                    List<Member> members=new ArrayList<>();
                    try(DirectoryStream<Path> files=Files.newDirectoryStream(dir,"*.json")){
                        for(Path path:files){
                            Member other=read(path);
                            if(other!=null&&other.joined)members.add(other);
                        }
                    }
                    members.sort(Comparator.comparingInt((Member v)->day.equals(v.day)?-v.score():0).thenComparing(v->v.name));
                    List<Object> rows=new ArrayList<>();
                    int rank=0,last=-1;
                    for(Member v:members){
                        int score=day.equals(v.day)?v.score():0;
                        if(score!=last){last=score;rank=rows.size()+1;}
                        rows.add(Arrays.asList(rank,v.name,score,m.id.equals(v.id)));
                    }
                    data.put("rows",rows);data.put("day",day);
                }
                res.getWriter().print(JSON.toJson(data));
            }
        }catch(NumberFormatException ex){fail(res,400,"计时参数不正确。");}
        catch(GeneralSecurityException|IOException ex){
            log("HealthVerse account service unavailable",ex);fail(res,503,"账号服务暂时不可用，请稍后再试。");
        }
    }
}
