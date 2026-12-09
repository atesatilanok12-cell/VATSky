
const express = require("express");
const path = require("path");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const db = require("./database");

const app = express();

const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET;

if (!JWT_SECRET || JWT_SECRET.length < 32) {
    throw new Error(
        "JWT_SECRET ayarlanmamış veya çok kısa. En az 32 karakter kullan."
    );
}

app.use(express.json({ limit: "10kb" }));
app.use(express.static(__dirname));

// ANA SAYFA
app.get("/", (req, res) => {
    res.sendFile(path.join(__dirname, "index.html"));
});

// PİLOT PROFİLİ
app.get("/profile", (req, res) => {
    res.sendFile(path.join(__dirname, "profile.html"));
});

// SUNUCU DURUMU
app.get("/api/status", (req, res) => {
    res.json({
        name: "VATSky",
        status: "online",
        message: "VATSky sunucusu çalışıyor!"
    });
});

// PİLOT KAYDI
app.post("/api/register", async (req, res) => {
    try {
        const { username, email, password } = req.body;

        if (
            typeof username !== "string" ||
            typeof email !== "string" ||
            typeof password !== "string"
        ) {
            return res.status(400).json({
                message: "Tüm alanları doğru şekilde doldurmalısın."
            });
        }

        const cleanUsername = username.trim();
        const cleanEmail = email.trim().toLowerCase();

        if (
            cleanUsername.length < 3 ||
            cleanUsername.length > 30 ||
            password.length < 8 ||
            password.length > 128 ||
            cleanEmail.length < 5 ||
            cleanEmail.length > 254 ||
            !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)
        ) {
            return res.status(400).json({
                message: "Kullanıcı adı, e-posta veya şifre geçersiz."
            });
        }

        const existing = db.prepare(
            "SELECT id FROM pilots WHERE username = ? OR email = ?"
        ).get(cleanUsername, cleanEmail);

        if (existing) {
            return res.status(409).json({
                message: "Bu kullanıcı adı veya e-posta zaten kayıtlı."
            });
        }

        const passwordHash = await bcrypt.hash(password, 12);
        const pilotId = "VS" + Date.now().toString().slice(-8);

        db.prepare(`
            INSERT INTO pilots
            (pilot_id, username, email, password_hash)
            VALUES (?, ?, ?, ?)
        `).run(
            pilotId,
            cleanUsername,
            cleanEmail,
            passwordHash
        );

        res.status(201).json({
            message: "VATSky pilot kaydın oluşturuldu!",
            pilotId
        });

    } catch (error) {
        console.error("Kayıt hatası:", error);

        if (error.code === "SQLITE_CONSTRAINT_UNIQUE") {
            return res.status(409).json({
                message: "Bu kullanıcı adı veya e-posta zaten kayıtlı."
            });
        }

        res.status(500).json({
            message: "Kayıt sırasında bir hata oluştu."
        });
    }
});

// PİLOT GİRİŞİ
app.post("/api/login", async (req, res) => {
    try {
        const { email, password } = req.body;

        if (
            typeof email !== "string" ||
            typeof password !== "string" ||
            password.length > 128
        ) {
            return res.status(400).json({
                message: "E-posta ve şifre gerekli."
            });
        }

        const cleanEmail = email.trim().toLowerCase();

        const pilot = db.prepare(
            "SELECT * FROM pilots WHERE email = ?"
        ).get(cleanEmail);

        if (!pilot) {
            return res.status(401).json({
                message: "E-posta veya şifre hatalı."
            });
        }

        const valid = await bcrypt.compare(
            password,
            pilot.password_hash
        );

        if (!valid) {
            return res.status(401).json({
                message: "E-posta veya şifre hatalı."
            });
        }

        const token = jwt.sign(
            { pilotId: pilot.pilot_id },
            JWT_SECRET,
            { expiresIn: "2h" }
        );

        res.json({
            message: "Giriş başarılı!",
            token,
            pilot: {
                pilotId: pilot.pilot_id,
                username: pilot.username,
                callsign: pilot.callsign
            }
        });

    } catch (error) {
        console.error("Giriş hatası:", error);

        res.status(500).json({
            message: "Giriş sırasında bir hata oluştu."
        });
    }
});

// SUNUCUYU BAŞLAT
app.listen(PORT, "0.0.0.0", () => {
    console.log("================================");
    console.log("       VATSKY SERVER");
    console.log("================================");
    console.log("Sunucu portu: " + PORT);
    console.log("Durum: ONLINE");
});
