"""
多语言剧本翻译工具 - 一键启动脚本（自动检测端口）

用法: python launch.py
"""

import os
import sys
import subprocess
import time
import webbrowser
import tempfile

ROOT = os.path.dirname(os.path.abspath(__file__))
BACKEND = os.path.join(ROOT, "backend")
FRONTEND = os.path.join(ROOT, "frontend")
VENV = os.path.join(ROOT, ".venv")
CONDA_EXE = os.environ.get("CONDA_EXE", "conda")


def print_banner():
    print("=" * 50)
    print("   多语言剧本翻译工具 v2.0.0")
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


def get_backend_port():
    """启动后端并等待其输出端口号"""
    port_file = os.path.join(tempfile.gettempdir(), "script_translator_port.txt")

    # 清理旧文件
    if os.path.exists(port_file):
        os.remove(port_file)

    print("[*] 启动后端（自动检测空闲端口）...")
    proc = subprocess.Popen(
        [CONDA_EXE, "run", "-p", VENV, "python", "main.py", "--port", "0", "--port-file", port_file],
        cwd=BACKEND,
        shell=False,
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True,
    )

    # 等待端口文件出现（最多 30 秒）
    port = None
    for _ in range(60):
        if os.path.exists(port_file):
            try:
                with open(port_file) as f:
                    content = f.read().strip()
                    if content:
                        port = int(content)
                        break
            except (ValueError, IOError):
                pass
        if proc.poll() is not None:
            # 后端进程已退出
            break
        time.sleep(0.5)

    if port is None:
        print("[!] 后端启动失败，可能端口被占用或环境有问题")
        proc.terminate()
        sys.exit(1)

    print(f"    后端端口: {port} ✓")
    return proc, port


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

    # 启动后端（自动检测端口）
    backend_proc, backend_port = get_backend_port()

    # 写入 .env 文件（Vite 原生支持，比环境变量更可靠）
    env_path = os.path.join(FRONTEND, ".env")
    with open(env_path, "w") as f:
        f.write(f"VITE_BACKEND_PORT={backend_port}\n")

    # 启动前端
    print("[*] 启动前端...")

    frontend_proc = subprocess.Popen(
        ["npm", "run", "dev"],
        cwd=FRONTEND,
        shell=True,
        env=env,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )

    print()
    print("=" * 50)
    print(f"   后端 API:  http://localhost:{backend_port}")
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
