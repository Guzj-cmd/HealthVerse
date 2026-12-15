using System;
using System.Diagnostics;
using System.IO;
using System.Drawing;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using System.Windows.Forms;
using System.Runtime.InteropServices;
using System.Collections.Generic;
using System.Web.Script.Serialization;
using Microsoft.Win32;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

[assembly:System.Reflection.AssemblyTitle("HealthVerse")]
[assembly:System.Reflection.AssemblyVersion("1.0.0.0")]

sealed class HealthVerse : Form {
    [DllImport("user32.dll")] static extern bool SetProcessDPIAware();
    [DllImport("user32.dll")] static extern bool RegisterHotKey(IntPtr h, int id, uint mod, uint key);
    [DllImport("user32.dll")] static extern bool UnregisterHotKey(IntPtr h, int id);
    [DllImport("user32.dll")] static extern bool ShowWindowAsync(IntPtr h,int mode);
    [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr h);
    const string origin="http://127.0.0.1:49183", root=origin+"/HealthVerse_Submission/public/";
    const string runPath=@"Software\Microsoft\Windows\CurrentVersion\Run";
    static readonly string app=Application.StartupPath;
    static readonly string data=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"HealthVerse","Desktop");
    readonly JavaScriptSerializer json=new JavaScriptSerializer();
    readonly WebView2 web=new WebView2();
    readonly NotifyIcon tray=new NotifyIcon();
    readonly Label status=new Label();
    readonly string secret=Guid.NewGuid().ToString("N")+Guid.NewGuid().ToString("N");
    readonly bool test,settings;
    Process service;
    Task<string> output;
    bool closing,registered,showDot=true,keepWindow=true;
    string state="idle";
    Icon green,yellow;

    [STAThread] static void Main(string[] args){
        SetProcessDPIAware();
        bool first;
        using(var mutex=new Mutex(true,@"Local\HealthVerse-Desktop",out first)){
            if(!first){
                foreach(var p in Process.GetProcessesByName("HealthVerse")){
                    if(p.Id!=Process.GetCurrentProcess().Id && p.MainWindowHandle!=IntPtr.Zero){
                        ShowWindowAsync(p.MainWindowHandle,9);SetForegroundWindow(p.MainWindowHandle);
                    }
                }
                return;
            }
            Directory.CreateDirectory(data);
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            Application.Run(new HealthVerse(args));
        }
    }
    void Log(string s){try{File.AppendAllText(Path.Combine(data,"desktop.log"),DateTime.Now.ToString("s")+" "+s+Environment.NewLine);}catch{}}
    HealthVerse(string[] args){
        test=Array.IndexOf(args,"--smoke-test")>=0;
        settings=test||Array.IndexOf(args,"--settings")>=0;
        Text="HealthVerse  ·  坐姿助手";Icon=new Icon(Path.Combine(app,"HealthVerse.ico"),64,64);
        green=Dot(Color.MediumSpringGreen);yellow=Dot(Color.Orange);
        MinimumSize=new Size(740,540);StartPosition=FormStartPosition.CenterScreen;
        Size=new Size(Math.Min(1520,Screen.PrimaryScreen.WorkingArea.Width),Math.Min(970,Screen.PrimaryScreen.WorkingArea.Height));
        WindowState=FormWindowState.Maximized;
        BackColor=Color.FromArgb(222,241,255);
        status.Dock=DockStyle.Fill;status.Font=new Font("Microsoft YaHei UI",19,FontStyle.Bold);
        status.ForeColor=Color.FromArgb(28,79,144);status.TextAlign=ContentAlignment.MiddleCenter;
        status.Text="HealthVerse\r\n\r\n正在准备坐姿助手…";
        web.Dock=DockStyle.Fill;web.DefaultBackgroundColor=BackColor;
        Controls.Add(web);Controls.Add(status);status.BringToFront();
        var menu=new ContextMenuStrip();
        menu.Items.Add("打开 HealthVerse",null,(s,e)=>Restore());
        menu.Items.Add("设置",null,(s,e)=>{Restore();Post("settings");});
        menu.Items.Add("开始 / 暂停监测",null,(s,e)=>Toggle());
        menu.Items.Add("结束监测",null,(s,e)=>Post("stop"));
        menu.Items.Add(new ToolStripSeparator());menu.Items.Add("退出",null,(s,e)=>Close());
        tray.ContextMenuStrip=menu;tray.Icon=Icon;tray.Text="HealthVerse";tray.Visible=true;
        tray.DoubleClick+=(s,e)=>Restore();tray.BalloonTipClicked+=(s,e)=>Restore();
        Shown+=async(s,e)=>await Start();
    }
    [DllImport("user32.dll")] static extern bool DestroyIcon(IntPtr h);
    Icon Dot(Color c){
        using(var bmp=new Bitmap(64,64))using(var g=Graphics.FromImage(bmp))using(var brush=new SolidBrush(c)){
            g.SmoothingMode=System.Drawing.Drawing2D.SmoothingMode.AntiAlias;
            g.DrawIcon(Icon,new Rectangle(0,0,64,64));g.FillEllipse(Brushes.White,34,34,30,30);g.FillEllipse(brush,37,37,24,24);
            IntPtr h=bmp.GetHicon();try{return (Icon)Icon.FromHandle(h).Clone();}finally{DestroyIcon(h);}
        }
    }
    void Restore(){if(WindowState==FormWindowState.Minimized)WindowState=FormWindowState.Normal;Show();Activate();}
    void Post(string type){if(web.CoreWebView2!=null)web.CoreWebView2.PostWebMessageAsJson(json.Serialize(new{type}));}
    void Toggle(){
        Restore();
        if(web.CoreWebView2==null)return;
        if(web.CoreWebView2.Source.StartsWith(root+"index.jsp"))web.CoreWebView2.Navigate(root+"index-clay.jsp#sense");
        else Post("shortcut");
    }
    void State(string next){
        bool starting=state=="idle" && next=="monitoring";
        state=next;tray.Icon=!showDot||state=="idle"?Icon:state=="paused"?yellow:green;
        tray.Text="HealthVerse · "+(state=="monitoring"?"监测中":state=="paused"?"已暂停":"待机");
        if(!keepWindow&&starting)WindowState=FormWindowState.Minimized;
    }
    protected override void WndProc(ref Message m){
        if(m.Msg==0x0312 && m.WParam.ToInt32()==314)Toggle();
        base.WndProc(ref m);
    }
    protected override void OnHandleDestroyed(EventArgs e){
        if(registered){UnregisterHotKey(Handle,314);registered=false;}
        base.OnHandleDestroyed(e);
    }
    bool Apply(Dictionary<string,object> p){
        bool ok=true;
        ShowInTaskbar=(bool)p["taskbar"];
        showDot=(bool)p["tray"];keepWindow=(bool)p["keepWindow"];State(state);
        if((bool)p["globalKeys"]!=registered){
            if(registered){UnregisterHotKey(Handle,314);registered=false;}
            else {registered=RegisterHotKey(Handle,314,0x4007,0x48);ok=registered;}
        }
        if(!test){
            using(var key=Registry.CurrentUser.CreateSubKey(runPath)){
                string command="\""+Application.ExecutablePath+"\"";
                if((bool)p["startup"]){if((string)key.GetValue("HealthVerse")!=command)key.SetValue("HealthVerse",command);}
                else if((string)key.GetValue("HealthVerse")==command)key.DeleteValue("HealthVerse",false);
            }
            File.WriteAllText(Path.Combine(data,"desktop.json"),json.Serialize(p));
        }
        return ok;
    }
    void MessageFromPage(object sender,CoreWebView2WebMessageReceivedEventArgs e){
        if(!e.Source.StartsWith(root+"index-clay.jsp",StringComparison.Ordinal) && !e.Source.StartsWith(root+"index.jsp",StringComparison.Ordinal))return;
        try{
            var msg=json.Deserialize<Dictionary<string,object>>(e.WebMessageAsJson);
            var type=(string)msg["type"];
            if(type=="preferences"){
                bool applied=false;
                try{applied=Apply((Dictionary<string,object>)msg["prefs"]);}catch(Exception err){Log(err.Message);}
                web.CoreWebView2.PostWebMessageAsJson(json.Serialize(new{type="applied",id=msg["id"],applied}));
            }else if(type=="state")State((string)msg["state"]);
            else if(type=="remind" && WindowState==FormWindowState.Minimized && state=="monitoring")
                tray.ShowBalloonTip(4000,"HealthVerse · 小伴","有一条坐姿提醒，打开工作台查看。",ToolTipIcon.Info);
            else if(type=="ready")Log("Ready: "+new Uri(e.Source).AbsolutePath);
        }catch(Exception err){Log(err.Message);}
    }
    static string Q(string path){return "\""+path+"\"";}
    async Task Boot(){
        string home=Path.Combine(app,"runtime");
        if(!File.Exists(Path.Combine(home,"bin","java.exe")))
            home=File.ReadAllText(Path.Combine(app,"java-home.txt")).Trim();
        var psi=new ProcessStartInfo(Path.Combine(home,"bin","java.exe"),
            "-Xmx256m -Djava.awt.headless=true -Dfile.encoding=UTF-8 -Duser.home="+Q(data)+" -Dcatalina.base="+Q(data)+" -Dcatalina.home="+Q(app)+
            " -cp "+Q(Path.Combine(app,"service")+";"+Path.Combine(app,@"lib\*"))+" LocalServer "+Q(data)+" "+Q(Path.Combine(app,"web")));
        psi.CreateNoWindow=true;psi.WorkingDirectory=app;psi.UseShellExecute=false;
        psi.RedirectStandardInput=true;psi.RedirectStandardOutput=true;psi.RedirectStandardError=true;
        psi.StandardErrorEncoding=Encoding.UTF8;
        service=new Process{StartInfo=psi};
        service.ErrorDataReceived+=(s,e)=>{if(e.Data!=null && (e.Data.Contains("Exception")||e.Data.Contains("ERROR")||e.Data.Contains("SEVERE")))Log(e.Data);};
        service.Start();service.BeginErrorReadLine();
        service.StandardInput.WriteLine(secret);service.StandardInput.Flush();
        var read=service.StandardOutput.ReadLineAsync();
        if(await Task.WhenAny(read,Task.Delay(24000))!=read||await read!="HV_READY")throw new Exception("本地服务启动失败，请检查 Java 和端口 49183。");
        output=service.StandardOutput.ReadToEndAsync();
    }

    async Task Start(){
        try{
            Log("Starting");
            var boot=Boot();
            var env=await CoreWebView2Environment.CreateAsync(null,Path.Combine(data,test?"TestView":"Workspace"));
            await web.EnsureCoreWebView2Async(env);
            await boot;
            if(closing)return;
            string file=Path.Combine(data,"desktop.json");
            if(!test && File.Exists(file))try{Apply(json.Deserialize<Dictionary<string,object>>(File.ReadAllText(file)));}catch(Exception err){Log(err.Message);}
            var core=web.CoreWebView2;
            core.Settings.IsStatusBarEnabled=false;
            core.Settings.IsWebMessageEnabled=true;
            core.Settings.AreHostObjectsAllowed=false;
            core.WebMessageReceived+=MessageFromPage;
            core.AddWebResourceRequestedFilter(origin+"/*",CoreWebView2WebResourceContext.All);
            core.WebResourceRequested+=(s,e)=>{
                if(e.Request.Uri.StartsWith(origin+"/",StringComparison.Ordinal))e.Request.Headers.SetHeader("X-HV-Desktop",secret);
            };
            core.NavigationStarting+=(s,e)=>{
                if(e.Uri.StartsWith(root,StringComparison.Ordinal))return;
                e.Cancel=true;
                if(e.IsUserInitiated)External(e.Uri);
            };
            core.NewWindowRequested+=(s,e)=>{e.Handled=true;if(e.IsUserInitiated)External(e.Uri);};
            core.PermissionRequested+=(s,e)=>{
                if(!e.Uri.StartsWith(origin+"/",StringComparison.Ordinal)||e.PermissionKind==CoreWebView2PermissionKind.Microphone)
                    e.State=CoreWebView2PermissionState.Deny;
            };
            await core.AddScriptToExecuteOnDocumentCreatedAsync(File.ReadAllText(Path.Combine(app,"bridge.js")));
            core.NavigationCompleted+=async(s,e)=>{
                if(!e.IsSuccess){status.Text="未能加载工作台  ·  "+e.WebErrorStatus;Log(status.Text);return;}
                status.Visible=false;web.Focus();State("idle");
                Log("Loaded "+new Uri(core.Source).AbsolutePath);
                if(test){
                    await Task.Delay(1250);
                    string report=await core.ExecuteScriptAsync(@"JSON.stringify({title:document.title, tabs:document.querySelectorAll('#hvMenu button').length, bridge:document.getElementById('hvNative')?.innerText, settings:document.querySelector('[data-view=mine] span')?.innerText, camera:!!document.getElementById('hvCamera')?.srcObject})");
                    Log("Smoke "+report);
                    await core.ExecuteScriptAsync("document.querySelector('[data-pref=globalKeys]').checked=false");
                    Log("Test "+await core.ExecuteScriptAsync(@"(()=>{
                        const q=s=>document.querySelector(s);
                        const buttons=[...document.querySelectorAll('#hvMenu button')];
                        const errors=[];
                        buttons.forEach((b,i)=>{b.click(); if(!document.querySelectorAll('#hvOptions>section')[i].matches(':not([hidden])'))errors.push(i)});
                        buttons[11].click();
                        q('[data-pref=globalKeys]').click();
                        return [errors,document.title,document.querySelector('#hvPersonal').clientHeight,document.querySelector('#hvTitle')?.innerText]
                    })()"));
                    await Task.Delay(500);
                    Log("Hotkey registered: "+registered);
                    await core.ExecuteScriptAsync("document.querySelector('[data-pref=globalKeys]').click()");
                    await Task.Delay(250);
                    Log("Hotkey released: "+(!registered));
                    Close();
                }
            };
            core.Navigate(root+(settings?"index-clay.jsp#settings":"index.jsp"));
        }catch(Exception err){
            Log(err.ToString());
            if(test){Close();return;}
            if(!closing){status.Visible=true;status.Text="HealthVerse\r\n\r\n"+err.Message;}
        }
    }
    void External(string address){
        Uri uri;
        if(Uri.TryCreate(address,UriKind.Absolute,out uri)&&(uri.Scheme=="https"||uri.Scheme=="mailto"))
            try{Process.Start(new ProcessStartInfo(uri.AbsoluteUri){UseShellExecute=true});}catch(Exception ex){Log(ex.Message);}
    }
    protected override void OnFormClosing(FormClosingEventArgs e){
        closing=true;
        tray.Visible=false;tray.Dispose();web.Dispose();
        green.Dispose();yellow.Dispose();
        try{
            if(service!=null&&!service.HasExited){
                service.StandardInput.Close();
                if(!service.WaitForExit(4000))service.Kill();
            }
        }catch(Exception ex){Log(ex.Message);}
        Log("Exit");
        base.OnFormClosing(e);
    }
}
