"""
多语言剧本翻译工具 - 独立 EXE 启动器
双击后显示交互菜单：启动 / 检查环境 / 配置环境
"""

import os
import sys
import subprocess
import time
import webbrowser
import socket
import atexit

ROOT = os.path.dirname(os.path.abspath(__file__))
if getattr(sys, 'frozen', False):
    ROOT = os.path.dirname(os.path.abspath(sys.executable))
BACKEND_DIR = os.path.join(ROOT, "backend")
FRONTEND_DIR = os.path.join(ROOT, "frontend")
VENV_DIR = os.path.join(ROOT, ".venv")

BACKEND_PORT = 0  # 0 = 自动检测空闲端口（优先从 8765 开始尝试）
FRONTEND_PORT = 5173

_procs = []


def find_conda():
    """查找 conda 可执行文件"""
    candidates = [
        os.environ.get("CONDA_EXE", ""),
        os.path.join(os.environ.get("USERPROFILE", ""), "Anaconda3", "Scripts", "conda.exe"),
        os.path.join(os.environ.get("USERPROFILE", ""), "anaconda3", "Scripts", "conda.exe"),
        os.path.join(os.environ.get("USERPROFILE", ""), "miniconda3", "Scripts", "conda.exe"),
        os.path.join(os.environ.get("USERPROFILE", ""), "Miniconda3", "Scripts", "conda.exe"),
        "conda",
    ]
    for c in candidates:
        if c and os.path.exists(c):
            return c
    return "conda"


CONDA = None  # 懒加载


def get_conda():
    global CONDA
    if CONDA is None:
        CONDA = find_conda()
    return CONDA


def is_port_open(port):
    s = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    try:
        s.bind(("127.0.0.1", port))
        s.close()
        return False
    except OSError:
        return True


def find_free_port(start=8765, max_attempts=50):
    """自动检测空闲端口（从 start 开始往上找）"""
    for offset in range(max_attempts):
        port = start + offset
        if not is_port_open(port):
            return port
    raise RuntimeError(f"无法在 {start}–{start + max_attempts} 范围内找到空闲端口")


def kill_port(port):
    try:
        subprocess.run(
            f'for /f "tokens=5" %a in (\'netstat -ano ^| findstr :{port}\') do taskkill /F /PID %a',
            shell=True, capture_output=True, timeout=5
        )
    except Exception:
        pass


def run_conda(cmd, cwd=None, silent=False):
    conda = get_conda()
    full_cmd = [conda, "run", "-p", VENV_DIR] + cmd
    kw = {"cwd": cwd or ROOT, "shell": False}
    if silent:
        kw["stdout"] = subprocess.DEVNULL
        kw["stderr"] = subprocess.DEVNULL
    proc = subprocess.Popen(full_cmd, **kw)
    _procs.append(proc)
    return proc


def cleanup():
    print("\n[*] 正在关闭所有服务...")
    for proc in _procs:
        try:
            proc.terminate()
        except Exception:
            pass
    time.sleep(1)
    for proc in _procs:
        try:
            proc.kill()
        except Exception:
            pass


# ─── 环境检查 ────────────────────────────────────────────────

def check_conda_installed():
    """检查 conda 是否可用"""
    conda = get_conda()
    if conda == "conda":
        try:
            subprocess.run(["conda", "--version"], capture_output=True, timeout=5)
            return True, "OK (PATH)"
        except Exception:
            return False, "未找到 conda"
    return True, f"OK ({conda})"


def check_venv():
    if os.path.exists(VENV_DIR):
        py = os.path.join(VENV_DIR, "python.exe")
        if os.path.exists(py):
            try:
                r = subprocess.run([py, "--version"], capture_output=True, timeout=5)
                return True, r.stdout.decode().strip()
            except Exception:
                return False, "Python 不可用"
        return False, "python.exe 缺失"
    return False, "虚拟环境不存在"


def check_python_deps():
    """检查后端关键依赖是否已安装"""
    if not os.path.exists(VENV_DIR):
        return False, "虚拟环境不存在"
    try:
        r = subprocess.run(
            [get_conda(), "run", "-p", VENV_DIR, "pip", "list"],
            capture_output=True, timeout=30
        )
        installed = r.stdout.decode().lower()
        needed = ["fastapi", "openpyxl", "aiosqlite", "uvicorn", "openai"]
        missing = [p for p in needed if p not in installed]
        if missing:
            return False, f"缺少: {', '.join(missing)}"
        return True, f"已安装 {len(needed)} 个核心包"
    except Exception as e:
        return False, str(e)


def check_nodejs():
    try:
        r = subprocess.run(["node", "--version"], capture_output=True, timeout=5)
        return True, r.stdout.decode().strip()
    except Exception:
        return False, "未安装 Node.js"


def check_npm_deps():
    if not os.path.exists(os.path.join(FRONTEND_DIR, "node_modules")):
        return False, "node_modules 不存在"
    if not os.path.exists(os.path.join(FRONTEND_DIR, "node_modules", "react")):
        return False, "依赖不完整"
    try:
        r = subprocess.run(
            ["npm", "ls", "--depth=0"],
            capture_output=True, timeout=10, cwd=FRONTEND_DIR, shell=True
        )
        return True, "已安装"
    except Exception:
        return False, "无法检测"


def check_ports():
    issues = []
    actual_backend = BACKEND_PORT if BACKEND_PORT > 0 else find_free_port()
    if is_port_open(actual_backend):
        issues.append(f"端口 {actual_backend}（后端）被占用")
    if is_port_open(FRONTEND_PORT):
        issues.append(f"端口 {FRONTEND_PORT}（前端）被占用")
    if issues:
        return False, "; ".join(issues)
    return True, f"{actual_backend}/{FRONTEND_PORT} 空闲"


# ─── 环境配置 ────────────────────────────────────────────────

def setup_venv():
    print("  [*] 创建 conda 虚拟环境 (Python 3.11)...")
    try:
        subprocess.run(
            [get_conda(), "create", "-p", VENV_DIR, "python=3.11", "-y"],
            cwd=ROOT, check=True
        )
        print("  [+] 虚拟环境创建完成")
        return True
    except Exception as e:
        print(f"  [!] 创建失败: {e}")
        return False


def setup_python_deps():
    print("  [*] 安装 Python 依赖...")
    req = os.path.join(BACKEND_DIR, "requirements.txt")
    if not os.path.exists(req):
        print("  [!] requirements.txt 未找到")
        return False
    try:
        subprocess.run(
            [get_conda(), "run", "-p", VENV_DIR, "pip", "install", "-r", req, "-q"],
            cwd=ROOT, check=True
        )
        print("  [+] Python 依赖安装完成")
        return True
    except Exception as e:
        print(f"  [!] 安装失败: {e}")
        return False


def setup_npm_deps():
    print("  [*] 安装 Node.js 依赖...")
    try:
        subprocess.run(
            ["npm", "install"],
            cwd=FRONTEND_DIR, check=True, shell=True
        )
        print("  [+] npm 依赖安装完成")
        return True
    except Exception as e:
        print(f"  [!] 安装失败: {e}")
        return False


# ─── 启动服务 ────────────────────────────────────────────────

def start_services():
    atexit.register(cleanup)

    # 自动检测后端端口
    actual_backend_port = BACKEND_PORT if BACKEND_PORT > 0 else find_free_port()

    # 前端端口释放
    if is_port_open(FRONTEND_PORT):
        print(f"[*] 端口 {FRONTEND_PORT} 已占用，尝试释放...")
        kill_port(FRONTEND_PORT)
        time.sleep(1)

    # 后端
    print(f"[*] 启动后端 API（端口 {actual_backend_port}）...")
    backend = run_conda(
        ["python", "-m", "uvicorn", "main:app", "--host", "0.0.0.0", "--port", str(actual_backend_port)],
        cwd=BACKEND_DIR
    )
    time.sleep(3)
    if backend.poll() is not None:
        print("[!] 后端启动失败，请检查日志")
        input("按 Enter 键退出...")
        sys.exit(1)
    print(f"    后端: http://localhost:{actual_backend_port} ✓")

    # 前端（传递端口给 Vite）
    print("[*] 启动前端...")
    os.environ["VITE_BACKEND_PORT"] = str(actual_backend_port)
    frontend = run_conda(
        ["cmd", "/c", "npm", "run", "dev"],
        cwd=FRONTEND_DIR,
    )
    time.sleep(3)
    print(f"    前端: http://localhost:{FRONTEND_PORT} ✓")
    print()
    print("=" * 54)
    print("    正在打开浏览器...")
    print("    关闭本窗口即可停止所有服务")
    print("=" * 54)

    webbrowser.open(f"http://localhost:{FRONTEND_PORT}")

    try:
        while True:
            if backend.poll() is not None:
                print("[!] 后端已意外退出")
                break
            time.sleep(1)
    except KeyboardInterrupt:
        pass


# ─── 主菜单 ──────────────────────────────────────────────────

def print_banner():
    print()
    print("=" * 54)
    print("         多语言剧本翻译工具 v2.0.0")
    print("=" * 54)
    print()


def menu_check():
    print_banner()
    print("  [ 环境检查 ]")
    print("  " + "-" * 40)

    items = [
        ("Conda",     check_conda_installed),
        ("虚拟环境",   check_venv),
        ("Python 依赖", check_python_deps),
        ("Node.js",   check_nodejs),
        ("npm 依赖",   check_npm_deps),
        ("端口状态",   check_ports),
    ]

    all_ok = True
    for label, fn in items:
        ok, detail = fn()
        status = "[OK]" if ok else "[!]"
        print(f"  {status:4} {label:12} {detail}")
        if not ok:
            all_ok = False

    print()
    if all_ok:
        print("  环境就绪，可以启动服务。")
    else:
        print("  环境不完整，建议执行 [3. 配置环境]。")
    print()
    input("按 Enter 返回主菜单...")


def menu_setup():
    print_banner()
    print("  [ 配置环境 ]")
    print("  " + "-" * 40)

    # Conda
    conda_ok, _ = check_conda_installed()
    if not conda_ok:
        print("[!] 未检测到 Conda，请先安装 Anaconda 或 Miniconda")
        print("    下载地址: https://docs.anaconda.com/miniconda/")
        print()
        input("按 Enter 返回主菜单...")
        return

    # 虚拟环境
    venv_ok, _ = check_venv()
    if not venv_ok:
        if not setup_venv():
            input("按 Enter 返回主菜单...")
            return
    else:
        print("  [OK] 虚拟环境已存在，跳过创建")

    # Python 依赖
    deps_ok, _ = check_python_deps()
    if not deps_ok:
        if not setup_python_deps():
            input("按 Enter 返回主菜单...")
            return
    else:
        print("  [OK] Python 依赖已就绪")

    # Node.js
    node_ok, _ = check_nodejs()
    if not node_ok:
        print("[!] 未检测到 Node.js，请先安装")
        print("    下载地址: https://nodejs.org/")
        print()
        input("按 Enter 返回主菜单...")
        return

    # npm 依赖
    npm_ok, _ = check_npm_deps()
    if not npm_ok:
        if not setup_npm_deps():
            input("按 Enter 返回主菜单...")
            return
    else:
        print("  [OK] npm 依赖已就绪")

    print()
    print("=" * 54)
    print("  环境配置完成！可以选择 [1. 启动服务]。")
    print("=" * 54)
    print()
    input("按 Enter 返回主菜单...")


def main():
    while True:
        print_banner()
        print("  请选择操作：")
        print()
        print("    1. 启动服务")
        print("    2. 检查环境")
        print("    3. 配置环境")
        print("    0. 退出")
        print()
        try:
            choice = input("  请输入选项 (0-3): ").strip()
        except (EOFError, KeyboardInterrupt):
            print("\n[*] 退出")
            break

        if choice == "1":
            # 快速自检
            venv_ok, _ = check_venv()
            npm_ok, _ = check_npm_deps()
            if not venv_ok or not npm_ok:
                print()
                print("[!] 环境尚未配置，请先执行 [3. 配置环境]")
                print()
                input("按 Enter 返回主菜单...")
                continue
            start_services()
            break
        elif choice == "2":
            menu_check()
        elif choice == "3":
            menu_setup()
        elif choice == "0":
            print("\n[*] 退出")
            break
        else:
            print("\n[!] 无效选项，请重新输入\n")
            time.sleep(0.5)


if __name__ == "__main__":
    main()