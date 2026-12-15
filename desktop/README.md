# HealthVerse 桌面版

Windows x64 单用户版。桌面和开始菜单均有 HealthVerse 快捷方式。关闭主窗口会退出程序和专用本地服务，最小化后可从系统托盘恢复。托盘菜单可打开设置、切换监测、结束监测或退出。

## 本机安装

在项目根目录完成 Maven 打包后使用 PowerShell 运行 `./desktop/Install.ps1`。参数 `-Tomcat` 指向 Tomcat 9 的目录，`-JavaHome` 指向 JDK 8 的目录。需要 .NET Framework 4.8、WebView2 运行时和 Windows PowerShell。安装脚本使用系统 C# 编译器，校验 Microsoft WebView2 SDK 包的 SHA-256。ICO 已随源码提供，可选用 Python 和 Pillow 执行 `desktop/make-icon.py` 重新绘制。

- 程序目录为 `%LOCALAPPDATA%\Programs\HealthVerse`，依赖本机 JDK 目录中的 Java。
- 用户数据目录为 `%LOCALAPPDATA%\HealthVerse\Desktop`。应用使用独立本地账号库、WebView2 用户目录和校准偏好，不同步网页端数据。
- 本地服务只监听 127.0.0.1 的 49183 端口。启动时生成会话令牌，仅应用窗口携带令牌。若端口已被占用，启动会中止。排查时查看用户数据目录中的 desktop.log。
- 更新前退出应用。仅更新网页资源可使用 `./desktop/Install.ps1 -AssetsOnly`。Windows 已安装的应用中可卸载 HealthVerse，卸载保留用户数据。
- 启动参数 `--settings` 可直达设置。`--smoke-test` 使用单独的测试窗口数据目录，检查设置切换和快捷键注册与释放，检查后自动退出。执行前需关闭正常运行的实例。

## 提醒与快捷键

在设置的系统分组开启全局快捷键后可使用 Ctrl + Alt + Shift + H。首次进入工作台需先完成或跳过引导。摄像头、个人校准和屏幕距离标定均由用户主动发起。最小化时，系统的通知和电源管理策略可能延迟提醒。托盘圆点用绿色表示监测中、橙色表示已暂停。开机启动默认为关，使用当前用户的 Windows 启动项。
