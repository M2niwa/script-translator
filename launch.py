"""
多语言剧本翻译工具 - 一键启动脚本

用法: python launch.py
"""

import os
import sys
import subprocess
import time
import webbrowser

ROOT = os.path.dirname(os.path.abspath(__file__))
BACKEND = os.path.join(ROOT, "backend")
FRONTEND = os.path.join(ROOT, "frontend")
VENV = os.path.join(ROOT, ".venv")
CONDA_EXE = os.environ.get("CONDA_EXE", "conda")


def print_banner():
    print("=" * 50)
    print("   多语言剧本翻译工具 v1.0.0")
    print("=" * 50)


def run_conda(cmd_args):
    """在 conda 虚拟环境中执行命令"""
    return subprocess.run(
        [CONDA_EXE, "run", "-p", VENV] + cmd_args,
        cwd=BACKEND,
        check=True,
    )


def check_conda():
    print("[*] 检查 Conda 环境...")
    if not os.path.exists(VENV):
        print("[!] 虚拟环境未找到，正在创建...")
        subprocess.run(
            [CONDA_EXE, "create", "-p", VENV, "python=3.11", "-y"],
            cwd=ROOT,
            check=True,
        )
    print(f"    虚拟环境: {VENV} ✓")


def install_backend_deps():
    print("[*] 安装后端依赖...")
    req = os.path.join(BACKEND, "requirements.txt")
    subprocess.run(
        [CONDA_EXE, "run", "-p", VENV, "pip", "install", "-r", req, "-q"],
        cwd=ROOT,
        check=True,
    )
    print("    后端依赖安装完成 ✓")


def install_frontend_deps():
    print("[*] 安装前端依赖...")
    if not os.path.exists(os.path.join(FRONTEND, "node_modules")):
        subprocess.run(
            ["npm", "install"],
            cwd=FRONTEND,
            check=True,
            shell=True,
        )
    print("    前端依赖安装完成 ✓")


def main():
    print_banner()

    check_conda()

    try:
        install_backend_deps()
    except Exception:
        print("[!] 后端依赖安装失败，请手动执行:")
        print(f"    pip install -r {os.path.join(BACKEND, 'requirements.txt')}")
        sys.exit(1)

    try:
        install_frontend_deps()
    except Exception:
        print("[!] 前端依赖安装失败，请确保已安装 Node.js，然后手动执行:")
        print(f"    cd {FRONTEND} && npm install")
        sys.exit(1)

    print()
    print("[*] 启动服务...")

    # 启动后端（使用 conda 虚拟环境）
    backend_proc = subprocess.Popen(
        [CONDA_EXE, "run", "-p", VENV, "python", "main.py"],
        cwd=BACKEND,
        shell=False,
    )

    # 启动前端
    frontend_proc = subprocess.Popen(
        ["npm", "run", "dev"],
        cwd=FRONTEND,
        shell=True,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )

    print()
    print("=" * 50)
    print("   后端 API:  http://localhost:8765")
    print("   前端页面:  http://localhost:5173")
    print("=" * 50)
    print()
    print("按 Ctrl+C 停止所有服务")

    # 等待一下再打开浏览器
    time.sleep(3)
    webbrowser.open("http://localhost:5173")

    try:
        backend_proc.wait()
    except KeyboardInterrupt:
        print("\n[*] 正在停止服务...")
        backend_proc.terminate()
        frontend_proc.terminate()
        print("[*] 已停止")


if __name__ == "__main__":
    main()
