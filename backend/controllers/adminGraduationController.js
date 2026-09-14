const crypto = require("crypto");
const prisma = require("../config/prisma");
const { parseId } = require("../utils/parseId");
const { upsertGraduationRecord } = require("../utils/graduation");
const { serializeGraduation, serializeCertificate, serializeUser } = require("../utils/serialize");

// GET /api/admin/programs/:id/graduation — every user enrolled in any
// course of this program, with their graduation progress recomputed fresh.
const listProgramGraduation = async (req, res) => {
    try {
        const programId = parseId(req.params.id);
        if (programId === null) return res.status(400).json({ status: "error", message: "Invalid program id" });

        const program = await prisma.programs.findUnique({ where: { id: programId } });
        if (!program) return res.status(404).json({ status: "error", message: "Program not found" });

        const enrolledUsers = await prisma.enrollments.findMany({
            where: { courses: { program_id: programId } },
            select: { user_id: true },
            distinct: ["user_id"]
        });

        const participants = [];
        for (const { user_id } of enrolledUsers) {
            const [record, user, certificate] = await Promise.all([
                upsertGraduationRecord(user_id, programId),
                prisma.users.findUnique({ where: { id: user_id }, select: { id: true, first_name: true, last_name: true, email: true } }),
                prisma.certificates.findFirst({ where: { user_id, program_id: programId } })
            ]);

            participants.push({
                ...serializeGraduation(record),
                user: serializeUser(user),
                certificate: certificate ? serializeCertificate(certificate) : null
            });
        }

        res.json({ status: "success", program: { id: program.id.toString(), name: program.name }, participants });
    } catch (error) {
        console.error("List program graduation error:", error);
        res.status(500).json({ status: "error", message: "Server error while listing graduation status" });
    }
};

// POST /api/admin/graduation/:userId/:programId/approve — re-verifies
// eligibility (never trust a stale client-side check), then marks the
// participant graduated and issues a certificate. One certificate per
// user+program; calling this again after issuance is refused, not silently
// re-issued.
const approveGraduation = async (req, res) => {
    try {
        const userId = parseId(req.params.userId);
        const programId = parseId(req.params.programId);
        if (userId === null || programId === null) {
            return res.status(400).json({ status: "error", message: "Invalid user id or program id" });
        }

        const record = await upsertGraduationRecord(userId, programId);
        if (!record.eligible) {
            return res.status(400).json({ status: "error", message: "This participant has not completed every required course yet" });
        }

        const existingCertificate = await prisma.certificates.findFirst({ where: { user_id: userId, program_id: programId } });
        if (existingCertificate) {
            return res.status(409).json({ status: "error", message: "A certificate has already been issued for this participant" });
        }

        const now = new Date();
        const certificateNumber = `EC-${now.getFullYear()}-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;

        const [updated, certificate] = await prisma.$transaction([
            prisma.participant_graduation.update({
                where: { user_id_program_id: { user_id: userId, program_id: programId } },
                data: {
                    approved: true,
                    approved_by: BigInt(req.user.id),
                    approved_at: now,
                    graduation_date: now,
                    status: "graduated"
                }
            }),
            prisma.certificates.create({
                data: { user_id: userId, program_id: programId, certificate_number: certificateNumber, issued_date: now, status: "issued" }
            })
        ]);

        res.status(201).json({ status: "success", graduation: serializeGraduation(updated), certificate: serializeCertificate(certificate) });
    } catch (error) {
        console.error("Approve graduation error:", error);
        res.status(500).json({ status: "error", message: "Server error while approving graduation" });
    }
};

module.exports = { listProgramGraduation, approveGraduation };
