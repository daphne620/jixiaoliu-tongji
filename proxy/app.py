"""济小六 API 代理 - Render 部署"""
from flask import Flask, request, jsonify, Response
from flask_cors import CORS
import urllib.request, json

app = Flask(__name__)
CORS(app, resources={r"/api/*": {"origins": "*"}})
ORIGIN = "https://ji-xiaoliu-tongji-2612.mindsleft3.chatgpt.site"

@app.route("/api/chat", methods=["GET","POST","OPTIONS"])
def chat():
    if request.method == "OPTIONS":
        return Response(status=204, headers={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Methods":"GET,POST,OPTIONS","Access-Control-Allow-Headers":"Content-Type"})
    if request.method != "POST": return jsonify({"error":"Method Not Allowed"}), 405
    try: body = request.get_json(force=True)
    except: return jsonify({"error":"Invalid JSON"}), 400
    if not body.get("campus") or not isinstance(body.get("messages"), list):
        return jsonify({"error":"Missing campus or messages"}), 400
    try:
        req = urllib.request.Request(ORIGIN+"/api/chat", data=json.dumps(body).encode(), headers={
            "Content-Type":"application/json","Origin":ORIGIN,"Referer":ORIGIN+"/",
            "User-Agent":"Mozilla/5.0 Chrome/120","Accept":"application/json, text/plain, */*"
        }, method="POST")
        with urllib.request.urlopen(req, timeout=45) as r:
            return Response(r.read(), status=r.status, headers={"Content-Type":"application/json","Access-Control-Allow-Origin":"*"})
    except urllib.error.HTTPError as e:
        return jsonify({"error":f"Origin HTTP {e.code}"}), 502
    except Exception as e:
        return jsonify({"error":str(e)}), 502

@app.route("/health")
def health(): return jsonify({"status":"ok"})

if __name__ == "__main__":
    import os
    app.run(host="0.0.0.0", port=int(os.environ.get("PORT",10000)))
