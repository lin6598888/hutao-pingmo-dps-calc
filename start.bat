@echo off
chcp 65001 >nul
cd /d "%~dp0"
if not exist "index.html" (
    echo [错误] 未找到 index.html，请确认完整目录文件未被移动。
    pause
    exit /b 1
)
echo 正在启动：胡萍夜钟（v7.3.50 启玄体系）DPS 计算与金数寻优器...
start "" "%~dp0index.html"
exit /b 0
