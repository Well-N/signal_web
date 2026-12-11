# Android 构建

Android 测试版可在 Android 8.0（API 26）及以上运行。手机本地保存来源配置和日报，抓取及分析由原生代码编排，模型请求发送到用户配置的 DeepSeek 服务。API Key 由 Android Keystore 保护。

## 构建测试 APK

准备 JDK 17、Android SDK Platform 35、Build Tools 35，并设置 `JAVA_HOME` 与 `ANDROID_HOME`。在 `android/` 目录执行：

```powershell
.\gradlew.bat lintDebug assembleDebug
```

在 macOS、Linux 或 GitHub Actions 上执行：

```bash
bash gradlew lintDebug assembleDebug
```

默认产物为 `android/app/build/outputs/apk/debug/app-debug.apk`。GitHub Actions 将测试 APK 保存为 `SignalWeb-Android-debug`。构建会将桌面来源配置和 Profile 复制到 APK 内。 [Gradle 配置](../android/app/build.gradle.kts) · [构建工作流](../.github/workflows/build-macos.yml)

## 安装与验证

1. 将 APK 传到测试设备并按系统提示安装，或执行 `adb install -r app/build/outputs/apk/debug/app-debug.apk`。
2. 在「设置」中填写 DeepSeek API Key，测试连接后保存。
3. 从「日报」运行一次。检查来源成功数量或错误提示、双语日报、历史和 PDF 导出。

Debug APK 用于测试，正式分发需要单独配置发布签名并完成真机验证。各端的采集适配器和正文提取实现有差异，测试时以 Android 的来源状态为准。 [Android 源码](../android/app/src/main/java/com/signalweb/android/) · [早期实现与验证记录](archive/16-ANDROID-LOCAL-APP.md)
