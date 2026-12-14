import argparse
import datetime
import ipaddress
import socket
from pathlib import Path

import uvicorn
from cryptography import x509
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import rsa
from cryptography.x509.oid import NameOID

BASE_DIR = Path(__file__).resolve().parent
CERTS_DIR = BASE_DIR / "certs"


def get_local_ips() -> list[str]:
    ips: set[str] = {"127.0.0.1"}
    try:
        hostname = socket.gethostname()
        for info in socket.getaddrinfo(hostname, None, socket.AF_INET):
            ip = info[4][0]
            if not ip.startswith("127."):
                ips.add(ip)
    except Exception:
        pass
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
            s.connect(("8.8.8.8", 80))
            ips.add(s.getsockname()[0])
    except Exception:
        pass
    return sorted(ips)


def ensure_self_signed_cert(ips: list[str]) -> tuple[Path, Path]:
    CERTS_DIR.mkdir(parents=True, exist_ok=True)
    cert_path = CERTS_DIR / "cert.pem"
    key_path = CERTS_DIR / "key.pem"
    if cert_path.exists() and key_path.exists():
        return cert_path, key_path

    key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    subject = issuer = x509.Name([
        x509.NameAttribute(NameOID.COMMON_NAME, "PatrimonioTI Local"),
        x509.NameAttribute(NameOID.ORGANIZATION_NAME, "PatrimonioTI"),
    ])

    san_entries: list[x509.GeneralName] = [x509.DNSName("localhost")]
    for ip_str in ips:
        try:
            san_entries.append(x509.IPAddress(ipaddress.ip_address(ip_str)))
        except ValueError:
            pass

    now = datetime.datetime.now(datetime.timezone.utc)
    cert = (
        x509.CertificateBuilder()
        .subject_name(subject)
        .issuer_name(issuer)
        .public_key(key.public_key())
        .serial_number(x509.random_serial_number())
        .not_valid_before(now - datetime.timedelta(days=1))
        .not_valid_after(now + datetime.timedelta(days=825))
        .add_extension(x509.SubjectAlternativeName(san_entries), critical=False)
        .sign(key, hashes.SHA256())
    )

    key_path.write_bytes(
        key.private_bytes(
            encoding=serialization.Encoding.PEM,
            format=serialization.PrivateFormat.TraditionalOpenSSL,
            encryption_algorithm=serialization.NoEncryption(),
        )
    )
    cert_path.write_bytes(cert.public_bytes(serialization.Encoding.PEM))
    return cert_path, key_path


def main():
    parser = argparse.ArgumentParser(description="Iniciar servidor PatrimônioTI")
    parser.add_argument("--host", default="0.0.0.0", help="Endereço de escuta (padrão: 0.0.0.0)")
    parser.add_argument("--port", type=int, default=8000, help="Porta HTTP/HTTPS (padrão: 8000)")
    parser.add_argument("--https", action="store_true", help="Ativa HTTPS com certificado local (necessário para câmera no celular via rede local)")
    parser.add_argument("--reload", action="store_true", help="Recarregar automaticamente ao editar código")
    args = parser.parse_args()

    ips = get_local_ips()
    scheme = "https" if args.https else "http"
    ssl_kwargs = {}

    if args.https:
        cert_path, key_path = ensure_self_signed_cert(ips)
        ssl_kwargs["ssl_certfile"] = str(cert_path)
        ssl_kwargs["ssl_keyfile"] = str(key_path)

    print("\n========================================================")
    print("  PatrimônioTI - Inventário de Equipamentos de TI")
    print("========================================================")
    print(f"  Acesso neste computador: {scheme}://localhost:{args.port}")
    for ip in ips:
        if ip != "127.0.0.1":
            print(f"  Acesso pelo celular (mesmo Wi-Fi): {scheme}://{ip}:{args.port}")
    if args.https:
        print("\n  [HTTPS Local] No celular, o navegador pode mostrar um aviso de")
        print("  certificado autoassinado. Clique em 'Avançado' -> 'Continuar'")
        print("  para liberar a câmera de leitura de código de barras.")
    else:
        print("\n  Dica: Para usar a câmera ao vivo no celular pela rede local,")
        print("  inicie com: .venv\\Scripts\\python.exe run.py --https --port 8443")
    print("========================================================\n")

    uvicorn.run("app.main:app", host=args.host, port=args.port, reload=args.reload, **ssl_kwargs)


if __name__ == "__main__":
    main()
