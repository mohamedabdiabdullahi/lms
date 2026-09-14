const prisma = require("../config/prisma");
const { upsertGraduationRecord } = require("../utils/graduation");
const { serializeGraduation, serializeCertificate } = require("../utils/serialize");

// GET /api/programs/:slug/graduation — the caller's own progress toward
// graduating this program, recomputed fresh on every request.
const getMyProgramGraduation = async (req, res) => {
    try {
        const program = await prisma.programs.findUnique({ where: { slug: req.params.slug } });
        if (!program) return res.status(404).json({ status: "error", message: "Program not found" });

        const userId = BigInt(req.user.id);
        const record = await upsertGraduationRecord(userId, program.id);
        const certificate = await prisma.certificates.findFirst({ where: { user_id: userId, program_id: program.id } });

        res.json({
            status: "success",
            graduation: serializeGraduation(record),
            certificate: certificate ? serializeCertificate(certificate) : null
        });
    } catch (error) {
        console.error("Get my program graduation error:", error);
        res.status(500).json({ status: "error", message: "Server error while checking graduation status" });
    }
};

// GET /api/certificates/me
const listMyCertificates = async (req, res) => {
    try {
        const certificates = await prisma.certificates.findMany({
            where: { user_id: BigInt(req.user.id) },
            include: { programs: { select: { name: true, slug: true } } },
            orderBy: { issued_date: "desc" }
        });

        res.json({ status: "success", certificates: certificates.map(serializeCertificate) });
    } catch (error) {
        console.error("List my certificates error:", error);
        res.status(500).json({ status: "error", message: "Server error while listing certificates" });
    }
};

module.exports = { getMyProgramGraduation, listMyCertificates };
