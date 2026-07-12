const express = require("express");
const router = express.Router();
const path = require("path");
const fs = require("fs");
const { v4: uuidv4 } = require("uuid");
const upload = require("../middleware/upload");
const { authenticate } = require("../middleware/auth");
const { parseXLSX } = require("../utils/xlsxParser");
const { parseCSV } = require("../utils/csvParser");
const prisma = require("../lib/prisma");
const { mapColumnsWithClaude } = require("../utils/columnMapper");
const { validateRows } = require("../utils/zodValidator");
const {
  extractHeaders,
  extractPreviewRows,
  applyMappingAndExtract,
} = require("../utils/xlsxParser");

router.post("/", authenticate, upload.single("file"), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: "No file uploaded" });
  }

  const io = new Server(httpServer, {
    cors: {
      origin: [
        process.env.CLIENT_URL,
        process.env.CLIENT_URL_PROD
      ].filter(Boolean),
      methods: ['GET', 'POST']
    }
  })
  const socketId = req.body.socketId;

  const emitProgress = (stage, percent, message) => {
    if (io && socketId) {
      io.to(socketId).emit("upload_progress", { stage, percent, message });
    }
  };

  const filePath = req.file.path;
  const fileExt = path.extname(req.file.originalname).toLowerCase();
  const batchId = uuidv4();

  try {
    emitProgress("parsing", 10, "Reading file...");

    let parsedItems = [];

    if (fileExt === ".xlsx" || fileExt === ".xls") {
      parsedItems = parseXLSX(filePath, batchId);
    } else if (fileExt === ".csv") {
      parsedItems = await parseCSV(filePath, batchId);
    }

    emitProgress(
      "parsing",
      40,
      `Parsed ${parsedItems.length} items. Checking duplicates...`
    );

    const duplicates = [];
    const validItems = [];

    for (const item of parsedItems) {
      if (item.nivNumber && item.lpRef) {
        const existing = await prisma.inventoryItem.findFirst({
          where: {
            nivNumber: item.nivNumber,
            lpRef: item.lpRef,
          },
        });
        if (existing) {
          duplicates.push({
            ...item,
            reason: "Duplicate NIV + L/P combination",
          });
          continue;
        }
      }
      validItems.push(item);
    }

    emitProgress(
      "inserting",
      60,
      `${validItems.length} valid items. Inserting to database...`
    );

    const insertedParents = {};

    for (let i = 0; i < validItems.length; i++) {
      const item = validItems[i];
      if (!item.isSubItem) {
        const created = await prisma.inventoryItem.create({
          data: {
            nivDate: item.nivDate,
            lpRef: item.lpRef,
            itemName: item.itemName,
            unit: item.unit,
            quantity: item.quantity,
            year: item.year,
            isSubItem: false,
            parentId: null,
            uploadBatchId: item.uploadBatchId,
            status: item.status,
          },
        });
        insertedParents[i] = created.id;
      }
    }

    for (const item of validItems) {
      if (item.isSubItem) {
        const realParentId =
          item.parentIndex !== null ? insertedParents[item.parentIndex] : null;

        await prisma.inventoryItem.create({
          data: {
            nivDate: item.nivDate,
            lpRef:  null,
            itemName: item.itemName,
            unit: item.unit,
            quantity: item.quantity,
            year: item.year,
            isSubItem: true,
            parentId: realParentId,
            uploadBatchId: item.uploadBatchId,
            status: item.status,
          },
        });
      }
    }

    emitProgress("done", 100, "Upload complete!");

    await prisma.auditLog.create({
      data: {
        action: "UPLOAD",
        details: JSON.stringify({
          filename: req.file.originalname,
          totalParsed: parsedItems.length,
          inserted: validItems.length,
          duplicatesSkipped: duplicates.length,
          batchId,
        }),
        userId: req.user.userId,
      },
    });

    fs.unlinkSync(filePath);

    res.json({
      success: true,
      batchId,
      totalParsed: parsedItems.length,
      inserted: validItems.length,
      duplicatesSkipped: duplicates.length,
      duplicates: duplicates.slice(0, 10),
    });
  } catch (error) {
    console.error("Upload error:", error);
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    emitProgress("error", 0, "Upload failed: " + error.message);
    res.status(500).json({ error: "Upload failed: " + error.message });
  }
});

router.get("/items", authenticate, async (req, res) => {
  try {
    const items = await prisma.inventoryItem.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        subItems: true,
      },
    });
    res.json({ items });
  } catch (error) {
    res.status(500).json({ error: "Failed to fetch items" });
  }
});

const uploadSessions = new Map();

setInterval(() => {
  const oneHourAgo = Date.now() - 60 * 60 * 1000;
  for (const [id, session] of uploadSessions.entries()) {
    if (session.uploadedAt < oneHourAgo) {
      if (fs.existsSync(session.filePath)) fs.unlinkSync(session.filePath);
      uploadSessions.delete(id);
    }
  }
}, 60 * 60 * 1000);

router.post("/step1", authenticate, upload.single("file"), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: "No file uploaded" });
  }

  const filePath = req.file.path;
  const fileExt = path.extname(req.file.originalname).toLowerCase();

  try {
    let headerInfo = { headerRowIndex: 1, headers: [] };

    if (fileExt === ".xlsx" || fileExt === ".xls") {
      headerInfo = extractHeaders(filePath);
    } else if (fileExt === ".csv") {
      const csvHeaders = await new Promise((resolve) => {
        const headers = [];
        fs.createReadStream(filePath)
          .pipe(require("csv-parser")())
          .on("headers", (h) => {
            headers.push(...h);
            resolve(h);
          })
          .on("error", () => resolve([]));
      });
      headerInfo = { headerRowIndex: 0, headers: csvHeaders };
    }

    const validHeaders = headerInfo.headers.filter(
      (h) => h !== null && h !== undefined && h !== ""
    );

    let claudeMapping = {};
    try {
      claudeMapping = await mapColumnsWithClaude(validHeaders);
    } catch (claudeError) {
      console.error("Claude mapping failed:", claudeError.message);
    }
    const previewRows = extractPreviewRows(
      filePath,
      headerInfo.headerRowIndex,
      3
    );

    const sessionId = uuidv4();
    uploadSessions.set(sessionId, {
      filePath,
      originalName: req.file.originalname,
      fileExt,
      headerRowIndex: headerInfo.headerRowIndex,
      headers: headerInfo.headers,
      uploadedAt: Date.now(),
      userId: req.user.userId,
    });

    res.json({
      sessionId,
      originalName: req.file.originalname,
      headers: headerInfo.headers,
      claudeMapping,
      previewRows,
    });
  } catch (error) {
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    console.error("Step 1 error:", error);
    res.status(500).json({ error: "Failed to analyze file: " + error.message });
  }
});

router.post("/step2", authenticate, async (req, res) => {
  const { sessionId, confirmedMapping } = req.body;

  if (!sessionId || !confirmedMapping) {
    return res
      .status(400)
      .json({ error: "sessionId and confirmedMapping are required" });
  }

  const session = uploadSessions.get(sessionId);
  if (!session) {
    return res
      .status(404)
      .json({
        error: "Upload session not found or expired. Please re-upload.",
      });
  }

  if (!fs.existsSync(session.filePath)) {
    return res
      .status(404)
      .json({ error: "Temp file not found. Please re-upload." });
  }

  try {
    const mappedRows = applyMappingAndExtract(
      session.filePath,
      session.headerRowIndex,
      session.headers,
      confirmedMapping,
      "preview"
    );


    const validationResults = validateRows(mappedRows);

    const summary = {
      total: validationResults.length,
      pass: validationResults.filter((r) => r.status === "pass").length,
      warn: validationResults.filter((r) => r.status === "warn").length,
      fail: validationResults.filter((r) => r.status === "fail").length,
    };

    res.json({
      summary,
      results: validationResults,
    });
  } catch (error) {
    console.error("Step 2 error:", error);
    res.status(500).json({ error: "Validation failed: " + error.message });
  }
});

router.post("/step3", authenticate, async (req, res) => {
  const { sessionId, confirmedMapping, socketId } = req.body;

  const session = uploadSessions.get(sessionId);
  if (!session) {
    return res
      .status(404)
      .json({ error: "Session expired. Please re-upload." });
  }

  const io = new Server(httpServer, {
    cors: {
      origin: [
        process.env.CLIENT_URL,
        process.env.CLIENT_URL_PROD
      ].filter(Boolean),
      methods: ['GET', 'POST']
    }
  })

  const emitProgress = (stage, percent, message) => {
    if (io && socketId) {
      io.to(socketId).emit("upload_progress", { stage, percent, message });
    }
  };

  try {
    emitProgress("validating", 20, "Re-validating rows...");

    const batchId = uuidv4();

    const mappedRows = applyMappingAndExtract(
      session.filePath,
      session.headerRowIndex,
      session.headers,
      confirmedMapping,
      batchId
    );

    const hasLpMapping = Object.values(confirmedMapping).includes("lp_ref");
    const hasNivMapping = Object.values(confirmedMapping).includes("niv_number");
    
    if (!hasLpMapping) {
      console.warn("⚠️ WARNING: L/P column was not mapped");
      console.warn(JSON.stringify(confirmedMapping));
    }
    
    if (!hasNivMapping) {
      console.warn("⚠️ WARNING: NIV column was not mapped");
    }
    

    const validationResults = validateRows(mappedRows);
    const insertableRows = validationResults
      .filter((r) => r.status === "pass" || r.status === "warn")
      .map((r) => r.data);

    emitProgress("checking", 40, "Checking for duplicates...");

    const duplicates = [];
    const validRows = [];
    for (const row of insertableRows) {
      if (row.niv_number && row.lp_ref) {
        const existing = await prisma.inventoryItem.findFirst({
          where: {
            lpRef: row.lp_ref,
            nivItem: {
              nivNumber: row.niv_number,
            },
          },
        });
        if (existing) {
          duplicates.push(row);
          continue;
        }
      }
      validRows.push(row);
    }

    emitProgress("inserting", 60, `Inserting ${validRows.length} records...`);

    let insertedCount = 0;

    const insertedParentIds = {};
    const insertedNivItemIds = {};

    for (let i = 0; i < validRows.length; i++) {
      const row = validRows[i];

      if (!row.isSubItem) {
        let nivItemId = null;

        if (row.niv_number && row.item_name) {
          const nivItem = await prisma.nivItem.upsert({
            where: {
              nivNumber_itemName: {
                nivNumber: row.niv_number,
                itemName: row.item_name,
              },
            },
            update: {},
            create: {
              nivNumber: row.niv_number,
              itemName: row.item_name,
            },
          });

          nivItemId = nivItem.id;

        }

        const created = await prisma.inventoryItem.create({
          data: {
            nivItemId: nivItemId,
            nivDate: row.niv_date || null,
            lpRef: row.lp_ref || null,
            itemName: row.item_name,
            unit: row.unit || null,
            quantity: row.quantity || null,
            year: row.year || null,
            isSubItem: false,
            parentId: null,
            uploadBatchId: batchId,
            status: "active",
          },
        });

        insertedParentIds[i] = created.id;
        insertedNivItemIds[i] = nivItemId;
        insertedCount++;
      }
    }

    for (const row of validRows) {
      if (row.isSubItem) {
        const realParentId =
          row.parentIndex !== null ? insertedParentIds[row.parentIndex] : null;

        const realNivItemId =
          row.parentIndex !== null ? insertedNivItemIds[row.parentIndex] : null;

        await prisma.inventoryItem.create({
          data: {
            nivItemId: realNivItemId,
            nivDate: row.niv_date || null,
            lpRef: null,
            itemName: row.item_name,
            unit: row.unit || null,
            quantity: row.quantity || null,
            year: row.year || null,
            isSubItem: true,
            parentId: realParentId,
            uploadBatchId: batchId,
            status: "active",
          },
        });

        insertedCount++;
      }
    }
    emitProgress("done", 100, "Complete!");

    await prisma.auditLog.create({
      data: {
        action: "UPLOAD",
        details: JSON.stringify({
          filename: session.originalName,
          batchId,
          inserted: insertedCount,
          duplicatesSkipped: duplicates.length,
          failedRows: validationResults.filter((r) => r.status === "fail")
            .length,
        }),
        userId: session.userId,
      },
    });

    if (fs.existsSync(session.filePath)) fs.unlinkSync(session.filePath);
    uploadSessions.delete(sessionId);

    res.json({
      success: true,
      batchId,
      inserted: insertedCount,
      duplicatesSkipped: duplicates.length,
      failedRows: validationResults.filter((r) => r.status === "fail").length,
    });
  } catch (error) {
    console.error("Step 3 error:", error);
    res.status(500).json({ error: "Insert failed: " + error.message });
  }
});

module.exports = router;
