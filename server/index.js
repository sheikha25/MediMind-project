
import "dotenv/config";
import express from "express";
import cors from "cors";
import mongoose from "mongoose";
import bcrypt from "bcrypt";
import UserModel from "./models/Users.js";
import MedicationModel from "./models/Medications.js";
import CaregiverLinkModel from "./models/CaregiverLinks.js";
import CaregiverReplacementRequestModel from "./models/CaregiverReplacementRequest.js";
import DoseRecordModel from "./models/DoseRecordModel.js";
import FeedbackModel from "./models/FeedbackModel.js";
import MessageModel from "./models/MessageModel.js";
import { updatePatientAchievements } from "./utils/updatePatientAchievements.js";
import nodemailer from "nodemailer";
import crypto from "crypto";
import multer from "multer";
import path from "path";
import fs from "fs";
import { predictChatbotIntent } from "./ml/chatbotPredictor.js";
import { classifyPrescriptionText } from "./ml/prescriptionPredictor.js";
import { getCachedSmartNotifications } from "./utils/smartNotificationCache.js";
import { getSmartBehaviorNotifications } from "./utils/smartBehaviorNotifications.js";
import { createRequire } from "node:module";
import { randomBytes } from "node:crypto";
import {systemKnowledgeAnswers,} from "./ml/chatbotKnowledge.js";

const require = createRequire(import.meta.url);

const omanMedications = require("../client/src/data/omanmedications.json");




const normalizeActiveIngredient = (value) => {
  const ingredient = String(value || "")
    .toLowerCase()
    .trim();

  if (
    !ingredient ||
    ingredient === "unknown" ||
    ingredient === "n/a"
  ) {
    return "";
  }

  return ingredient
    // Remove strength values such as 500 MG or 5 ML
    .replace(/\b\d+(?:\.\d+)?\s*(?:mg|mcg|g|ml|iu|%)\b/gi, "")
    // Remove spaces and punctuation
    .replace(/[^a-z0-9]/g, "");
};

const getMedicationIngredients = (medication) => {
  return [
    medication?.activeIngredient1,
    medication?.activeIngredient2,
  ]
    .map(normalizeActiveIngredient)
    .filter(Boolean);
};

const findSharedIngredients = (firstMedication, secondMedication) => {
  const firstIngredients = getMedicationIngredients(firstMedication);
  const secondIngredients = getMedicationIngredients(secondMedication);

  return firstIngredients.filter((ingredient) =>
    secondIngredients.includes(ingredient)
  );
};

const normalizeMedicationName = (name) =>
  String(name || "")
    .trim()
    .toLowerCase()
    .replace(/\b\d+(?:\.\d+)?\s*(mg|mcg|g|ml|iu)\b/g, " ")
    .replace(/\b(tablets?|capsules?|soft\s*gelatin|softgels?)\b/g, " ")
    .replace(/[^a-z0-9]/g, "");



const medicationNameDistance = (first, second) => {
  const a = normalizeMedicationName(first);
  const b = normalizeMedicationName(second);

  const rows = a.length + 1;
  const columns = b.length + 1;

  const distances = Array.from(
    { length: rows },
    () => Array(columns).fill(0)
  );

  for (let i = 0; i < rows; i++) {
    distances[i][0] = i;
  }

  for (let j = 0; j < columns; j++) {
    distances[0][j] = j;
  }

  for (let i = 1; i < rows; i++) {
    for (let j = 1; j < columns; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;

      distances[i][j] = Math.min(
        distances[i - 1][j] + 1,
        distances[i][j - 1] + 1,
        distances[i - 1][j - 1] + cost
      );

      if (
        i > 1 &&
        j > 1 &&
        a[i - 1] === b[j - 2] &&
        a[i - 2] === b[j - 1]
      ) {
        distances[i][j] = Math.min(
          distances[i][j],
          distances[i - 2][j - 2] + 1
        );
      }
    }
  }

  return distances[a.length][b.length];
};



const uploadsDirectory = "uploads";

if (!fs.existsSync(uploadsDirectory)) {
  fs.mkdirSync(uploadsDirectory, {
    recursive: true,
  });
}

const storage = multer.diskStorage({
  destination: (req, file, callback) => {
    callback(null, uploadsDirectory);
  },

  filename: (req, file, callback) => {
    const uniqueFileName =
      Date.now() +
      "-" +
      Math.round(Math.random() * 1e9) +
      path.extname(file.originalname);

    callback(null, uniqueFileName);
  },
});

const upload = multer({
  storage,

  limits: {
    fileSize: 5 * 1024 * 1024,
  },

  fileFilter: (req, file, callback) => {
    const allowedTypes = [
      "application/pdf",
      "image/jpeg",
      "image/png",
    ];

    if (allowedTypes.includes(file.mimetype)) {
      callback(null, true);
    } else {
      callback(
        new Error(
          "Only PDF, JPG, JPEG, and PNG files are allowed."
        )
      );
    }
  },
});

const app = express();
app.use(cors());
app.use(express.json());
app.use("/uploads", express.static("uploads"));


const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: "MediMindproject@gmail.com",
    pass: "puvenkivfsahgwdc",
  },
});
/*const multer = require("multer");
const path = require("path");
const fs = require("fs");*/


app.use((error, req, res, next) => {
  if (error instanceof multer.MulterError) {
    if (error.code === "LIMIT_FILE_SIZE") {
      return res.status(400).send({
        success: false,
        message:
          "The certificate file must be smaller than 5 MB",
      });
    }

    return res.status(400).send({
      success: false,
      message: error.message,
    });
  }

  if (error) {
    return res.status(400).send({
      success: false,
      message: error.message,
    });
  }

  next();
});



app.get("/admin/users", async (req, res) => {
  try {
    const users = await UserModel.find(
      {},
      {
        password: 0,
      }
    ).sort({ name: 1 });

    const patients = users.filter(
      (user) => user.role === "patient"
    );

    const caregivers = users.filter(
      (user) => user.role === "caregiver"
    );

    res.send({
      success: true,
      users,
      summary: {
        totalUsers: users.length,
        patients: patients.length,
        caregivers: caregivers.length,
      },
    });
  } catch (error) {
    console.error("Admin users error:", error);

    res.status(500).send({
      success: false,
      users: [],
      message: "Unable to load users.",
    });
  }
});

// Admin - View Account Deletion Requests
app.get("/admin/deletion-requests", async (req, res) => {
  try {
    const requests = await UserModel.find(
      {
        role: { $in: ["patient", "caregiver"] },
        accountDeletionStatus: "Pending",
      },
      {
        name: 1,
        email: 1,
        role: 1,
        accountDeletionStatus: 1,
      }
    ).sort({ name: 1 });

    return res.status(200).json({
      success: true,
      requests,
    });
  } catch (error) {
    console.error("Deletion requests error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to load deletion requests.",
    });
  }
});

// Admin - Reject Account Deletion Request
app.put("/admin/deletion-requests/:userId/reject", async (req, res) => {
  try {
    const { userId } = req.params;

    if (!mongoose.isValidObjectId(userId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid user ID.",
      });
    }

    const user = await UserModel.findOneAndUpdate(
      {
        _id: userId,
        role: { $in: ["patient", "caregiver"] },
        accountDeletionStatus: "Pending",
      },
      {
        $set: {
          accountDeletionStatus: "Rejected",
        },
      },
      { new: true }
    ).select("name email role accountDeletionStatus");

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "Pending deletion request not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Account deletion request rejected.",
      user,
    });
  } catch (error) {
    console.error("Reject deletion request error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to reject deletion request.",
    });
  }
});

// Admin - Approve Account Deletion
app.delete("/admin/deletion-requests/:userId/approve", async (req, res) => {
  let session;

  try {
    const { userId } = req.params;
    const { adminEmail, adminPassword } = req.body;

    if (!mongoose.isValidObjectId(userId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid user ID.",
      });
    }

    if (
      typeof adminEmail !== "string" ||
      !adminEmail.trim() ||
      typeof adminPassword !== "string" ||
      !adminPassword
    ) {
      return res.status(400).json({
        success: false,
        message: "Admin email and password are required.",
      });
    }

    // Verify administrator credentials
    const admin = await UserModel.findOne({
      email: adminEmail.trim().toLowerCase(),
      role: "admin",
    });

    if (!admin || !(await bcrypt.compare(adminPassword, admin.password))) {
      return res.status(403).json({
        success: false,
        message: "Invalid administrator credentials.",
      });
    }

    const user = await UserModel.findOne({
      _id: userId,
      role: { $in: ["patient", "caregiver"] },
      accountDeletionStatus: "Pending",
    });

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "Pending deletion request not found.",
      });
    }

    const email = user.email.trim().toLowerCase();

    session = await mongoose.startSession();

    await session.withTransaction(async () => {
      const account = await UserModel.findOne({
        _id: userId,
        role: { $in: ["patient", "caregiver"] },
        accountDeletionStatus: "Pending",
      }).session(session);

      if (!account) {
        throw new Error("Pending deletion request no longer exists.");
      }

      if (account.role === "patient") {
        const medications = await MedicationModel.find({
          userEmail: email,
        })
          .select("_id")
          .session(session);

        const medicationIds = medications.map((medication) => medication._id);

        await DoseRecordModel.deleteMany(
          {
            $or: [
              { userEmail: email },
              { medicationId: { $in: medicationIds } },
            ],
          },
          { session }
        );

        await MedicationModel.deleteMany(
          { userEmail: email },
          { session }
        );

        await CaregiverLinkModel.deleteMany(
          { patientEmail: email },
          { session }
        );
      }

      if (account.role === "caregiver") {
        await CaregiverLinkModel.deleteMany(
          { caregiverEmail: email },
          { session }
        );
      }

      await UserModel.deleteOne(
        { _id: account._id },
        { session }
      );
    });

    return res.status(200).json({
      success: true,
      message: "Account permanently deleted.",
    });
  } catch (error) {
    console.error("Approve deletion request error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to approve account deletion.",
    });
  } finally {
    if (session) {
      await session.endSession();
    }
  }
});

app.put(
  "/admin/caregivers/:id/verification",
  async (req, res) => {
    try {
      const { id } = req.params;
      const { status } = req.body;

      if (!["Verified", "Rejected"].includes(status)) {
        return res.status(400).send({
          success: false,
          message: "Invalid verification status",
        });
      }

      const caregiver = await UserModel.findOne({
        _id: id,
        role: "caregiver",
      });

      if (!caregiver) {
        return res.status(404).send({
          success: false,
          message: "Caregiver not found",
        });
      }

      if (
        !caregiver.certificates ||
        caregiver.certificates.length === 0
      ) {
        return res.status(400).send({
          success: false,
          message:
            "Caregiver has not submitted a professional certificate",
        });
      }

      caregiver.professionalVerificationStatus =
        status;

      caregiver.professionalVerifiedAt =
        status === "Verified"
          ? new Date()
          : null;

      await caregiver.save();

      res.send({
        success: true,
        message:
          status === "Verified"
            ? "Caregiver verified successfully"
            : "Caregiver verification rejected",
        caregiver,
      });
    } catch (error) {
      console.log(
        "Caregiver Verification Error:",
        error
      );

      res.status(500).send({
        success: false,
        message:
          "Unable to update caregiver verification",
      });
    }
  }
);

app.get(
  "/caregiver/my-patients/:caregiverEmail",
  async (req, res) => {
    try {
      const caregiverEmail = decodeURIComponent(
        req.params.caregiverEmail
      );

      const currentUser = await UserModel.findOne({
        email: caregiverEmail,
        role: "caregiver",
      }).select("email role");

      if (
        !currentUser ||
        currentUser.role !== "caregiver" ||
        currentUser.email.toLowerCase() !== caregiverEmail.toLowerCase()
      ) {
        return res.status(403).json({
          success: false,
          message: "Unauthorized access to patient information.",
        });
      }

      const patients =
        await CaregiverLinkModel.aggregate([
          {
            $match: {
              caregiverEmail: currentUser.email,
              status: "Accepted",
            },
          },
          {
            $lookup: {
              from: "UsersTbl",
              localField: "patientEmail",
              foreignField: "email",
              as: "patientDetails",
            },
          },
          {
            $unwind: {
              path: "$patientDetails",
              preserveNullAndEmptyArrays: false,
            },
          },
          {
            $project: {
              relationship: 1,
              patientEmail: 1,
              medicationManagementPermission: 1,

              patientName:
                "$patientDetails.name",

              patientPhoneNumber:
                "$patientDetails.phoneNumber",

              patientProfilePicture:
                "$patientDetails.profilepic",

              medicalConditions:
                "$patientDetails.medicalCondition",

              age: "$patientDetails.age",
              height: "$patientDetails.height",
              weight: "$patientDetails.weight",
              bloodType:
                "$patientDetails.bloodType",
              allergies:
                "$patientDetails.allergies",
              emergencyContact:
                "$patientDetails.emergencyContact",
            },
          },
          {
            $sort: {
              patientName: 1,
            },
          },
        ]);

      res.send({
        success: true,
        patients,
      });
    } catch (error) {
      console.error(
        "Fetch linked patients error:",
        error
      );

      res.status(500).send({
        success: false,
        patients: [],
        message:
          "Unable to load linked patients.",
      });
    }
  }
);

app.put("/patient/profile", async (req, res) => {
  try {
    const {
      email,
      name,
      phoneNumber,
      age,
      height,
      weight,
      bloodType,
      allergies,
      emergencyContact,
      location,
      latitude,
      longitude,
    } = req.body;

    if (!email) {
      return res.status(400).send({
        success: false,
        message: "Patient email is required.",
      });
    }


    // Validate patient age before updating the database.
    if (
      age !== "" &&
      age !== null &&
      age !== undefined
    ) {
      const numericAge = Number(age);

      if (
        !Number.isInteger(numericAge) ||
        numericAge < 0 ||
        numericAge > 120
      ) {
        return res.status(400).send({
          success: false,
          message:
            "Please enter a valid age between 0 and 120 (whole numbers only).",
        });
      }
    }

    const formattedAllergies = Array.isArray(allergies)
      ? allergies
        .map((allergy) => allergy.trim())
        .filter(Boolean)
      : [];

    const updatedPatient =
      await UserModel.findOneAndUpdate(
        {
          email,
          role: "patient",
        },
        {
          $set: {
            name: name?.trim() || "",

            phoneNumber:
              phoneNumber?.trim() || "",

            age:
              age === "" ||
                age === null ||
                age === undefined
                ? null
                : Number(age),

            height:
              height === "" ||
                height === null ||
                height === undefined
                ? undefined
                : Number(height),

            weight:
              weight === "" ||
                weight === null ||
                weight === undefined
                ? undefined
                : Number(weight),

            bloodType:
              bloodType?.trim() || "",

            allergies:
              formattedAllergies,

            emergencyContact:
              emergencyContact?.trim() || "",

            location:
              location?.trim() || "",

            latitude:
              latitude === "" ||
                latitude === null ||
                latitude === undefined
                ? undefined
                : Number(latitude),

            longitude:
              longitude === "" ||
                longitude === null ||
                longitude === undefined
                ? undefined
                : Number(longitude),
          },
        },
        {
          returnDocument: "after",
          runValidators: true,
        }
      );

    if (!updatedPatient) {
      return res.status(404).send({
        success: false,
        message: "Patient account not found.",
      });
    }

    return res.send({
      success: true,
      message:
        "Patient profile updated successfully.",
      user: updatedPatient,
    });
  } catch (error) {
    console.error(
      "Patient profile update error:",
      error
    );

    return res.status(500).send({
      success: false,
      message:
        "Unable to update patient profile.",
    });
  }
});



app.get(
  "/caregiver/patient-medications/:caregiverEmail/:patientEmail",
  async (req, res) => {
    try {
      const caregiverEmail = decodeURIComponent(
        req.params.caregiverEmail
      );

      const patientEmail = decodeURIComponent(
        req.params.patientEmail
      );

      const currentUser = await UserModel.findOne({
        email: caregiverEmail,
        role: "caregiver",
      }).select("email role");

      if (
        !currentUser ||
        currentUser.role !== "caregiver" ||
        currentUser.email.toLowerCase() !== caregiverEmail.toLowerCase()
      ) {
        return res.status(403).json({
          success: false,
          medications: [],
          message: "Unauthorized access to patient medications.",
        });
      }

      const acceptedLink =
        await CaregiverLinkModel.findOne({
          caregiverEmail: currentUser.email,
          patientEmail,
          status: "Accepted",
        });

      if (!acceptedLink) {
        return res.status(403).send({
          success: false,
          medications: [],
          message:
            "You do not have permission to view this patient's medications.",
        });
      }

      const medications =
        await MedicationModel.find({
          userEmail: patientEmail,
        }).sort({
          medicationName: 1,
        });

      res.send({
        success: true,
        medications,
      });
    } catch (error) {
      console.error(
        "Fetch patient medications error:",
        error
      );

      res.status(500).send({
        success: false,
        medications: [],
        message:
          "Unable to load patient medications.",
      });
    }
  }
);

app.put(
  "/patient/caregiver-medication-permission",
  async (req, res) => {
    try {
      const {
        patientEmail,
        caregiverEmail,
        allowed,
      } = req.body;

      if (
        !patientEmail ||
        !caregiverEmail ||
        typeof allowed !== "boolean"
      ) {
        return res.status(400).send({
          success: false,
          message: "Invalid permission request.",
        });
      }

      const link =
        await CaregiverLinkModel.findOneAndUpdate(
          {
            patientEmail,
            caregiverEmail,
            status: "Accepted",
          },
          {
            medicationManagementPermission:
              allowed,
          },
          {
            returnDocument: "after",
          }
        );

      if (!link) {
        return res.status(404).send({
          success: false,
          message:
            "Accepted caregiver connection not found.",
        });
      }

      res.send({
        success: true,
        medicationManagementPermission:
          link.medicationManagementPermission,
        message: allowed
          ? "Medication management permission granted."
          : "Medication management permission revoked.",
      });
    } catch (error) {
      console.error(
        "Medication permission error:",
        error
      );

      res.status(500).send({
        success: false,
        message:
          "Unable to update medication management permission.",
      });
    }
  }
);


app.delete(
  "/caregiver/patient-medications/:caregiverEmail/:patientEmail/:medicationId",
  async (req, res) => {
    try {
      const { caregiverEmail, patientEmail, medicationId } = req.params;
      const decodedCaregiverEmail = decodeURIComponent(caregiverEmail);
      const decodedPatientEmail = decodeURIComponent(patientEmail);

      const currentUser = await UserModel.findOne({
        email: decodedCaregiverEmail,
        role: "caregiver",
      }).select("email role");

      if (
        !currentUser ||
        currentUser.role !== "caregiver" ||
        currentUser.email.toLowerCase() !==
        decodedCaregiverEmail.toLowerCase()
      ) {
        return res.status(403).json({
          success: false,
          message: "Unauthorized medication management.",
        });
      }
      const link = await CaregiverLinkModel.findOne({
        caregiverEmail: currentUser.email,
        patientEmail: decodedPatientEmail,
        status: "Accepted",
        medicationManagementPermission: true,
      });

      if (!link) {
        return res.status(403).send({
          success: false,
          message: "Patient has not allowed medication management.",
        });
      }


const medication = await MedicationModel.findOne({
  _id: medicationId,
  userEmail: decodedPatientEmail,
});

if (!medication) {
  return res.status(404).json({
    success: false,
    message: "Medication not found.",
  });
}

// Active medications cannot be deleted.
if (medication.isActive !== false) {
  return res.status(409).json({
    success: false,
    message:
      "Cannot delete an active medication. Please deactivate it first.",
  });
}

// Delete only if it is still inactive.
const deletedMedication =
  await MedicationModel.findOneAndDelete({
    _id: medicationId,
    userEmail: decodedPatientEmail,
    isActive: false,
  });

if (!deletedMedication) {
  return res.status(409).json({
    success: false,
    message: "Medication status changed. Please refresh.",
  });
}



await DoseRecordModel.deleteMany({
  medicationId: medicationId,
  status: "Upcoming",
});


      return res.send({
        success: true,
        message: "Medication deleted successfully.",
      });
    } catch (error) {
      console.error("Caregiver delete medication error:", error);

      return res.status(500).send({
        success: false,
        message: "Unable to delete medication.",
      });
    }
  }
);


app.put(
  "/caregiver/patient-medications/:caregiverEmail/:patientEmail/:medicationId",
  async (req, res) => {
    try {
      const {
        caregiverEmail,
        patientEmail,
        medicationId,
      } = req.params;

      const decodedCaregiverEmail =
        decodeURIComponent(caregiverEmail);

      const decodedPatientEmail =
        decodeURIComponent(patientEmail);

      const currentUser = await UserModel.findOne({
        email: decodedCaregiverEmail,
        role: "caregiver",
      }).select("email role");

      if (
        !currentUser ||
        currentUser.role !== "caregiver" ||
        currentUser.email.toLowerCase() !==
        decodedCaregiverEmail.toLowerCase()
      ) {
        return res.status(403).json({
          success: false,
          message: "Unauthorized medication management.",
        });
      }

      const link = await CaregiverLinkModel.findOne({
        caregiverEmail: currentUser.email,
        patientEmail: decodedPatientEmail,
        status: "Accepted",
        medicationManagementPermission: true,
      });

      if (!link) {
        return res.status(403).send({
          success: false,
          message:
            "Patient has not allowed medication management.",
        });
      }

      const {
        medicationName,
        dosage,
        frequency,
        timing,
        timingOffsetMinutes,
        reminderTimes,
        startDate,
        isActive,
        instructions,
        prescriptionImage,
      } = req.body;

      if (
        !medicationName ||
        !dosage ||
        !frequency ||
        !timing ||
        !startDate
      ) {
        return res.status(400).send({
          success: false,
          message:
            "Please complete all required medication fields.",
        });
      }

      let parsedReminderTimes = reminderTimes;

      if (typeof reminderTimes === "string") {
        try {
          parsedReminderTimes =
            JSON.parse(reminderTimes);
        } catch {
          return res.status(400).send({
            success: false,
            message:
              "Reminder times are not formatted correctly.",
          });
        }
      }

      if (!Array.isArray(parsedReminderTimes)) {
        parsedReminderTimes = [];
      }

      const currentMedication =
        await MedicationModel.findOne({
          _id: medicationId,
          userEmail: decodedPatientEmail,
        });

      if (!currentMedication) {
        return res.status(404).send({
          success: false,
          message: "Medication not found.",
        });
      }

      const updatedMedication =
        await MedicationModel.findOneAndUpdate(
          {
            _id: medicationId,
            userEmail: decodedPatientEmail,
          },
          {
            $set: {
              medicationName: medicationName.trim(),
              dosage: dosage.trim(),
              frequency: frequency.trim(),
              timing: timing.trim(),


              timingOffsetMinutes:
                Number(timingOffsetMinutes || 0),

              reminderTimes:
                parsedReminderTimes,

              startDate:
                new Date(startDate),

              isActive:
                typeof isActive === "boolean"
                  ? isActive
                  : isActive !== "false",

              instructions:
                instructions?.trim() || "",

              prescriptionImage:
                prescriptionImage ||
                currentMedication.prescriptionImage ||
                "",
            },
          },
          {
            returnDocument: "after",
            runValidators: true,
          }
        );

      await DoseRecordModel.deleteMany({
        medicationId,
        status: "Upcoming",
      });

      return res.send({
        success: true,
        message:
          "Medication updated successfully.",
        medication: updatedMedication,
      });
    } catch (error) {
      console.error(
        "Caregiver update medication error:",
        error
      );

      return res.status(500).send({
        success: false,
        message:
          "Unable to update medication.",
      });
    }
  }
);




app.post(
  "/caregiver/patient-medications/:caregiverEmail/:patientEmail",
  upload.single("prescription"),
  async (req, res) => {
    try {
      const caregiverEmail = decodeURIComponent(
        req.params.caregiverEmail
      );

      const patientEmail = decodeURIComponent(
        req.params.patientEmail
      );

      // 1. Verify caregiver
      const currentUser = await UserModel.findOne({
        email: caregiverEmail,
        role: "caregiver",
      }).select("email role");

      if (
        !currentUser ||
        currentUser.role !== "caregiver" ||
        currentUser.email.toLowerCase() !== caregiverEmail.toLowerCase()
      ) {
        return res.status(403).json({
          success: false,
          message: "Unauthorized medication management.",
        });
      }

      // 2. Check accepted connection and permission
      const link = await CaregiverLinkModel.findOne({
        caregiverEmail: currentUser.email,
        patientEmail,
        status: "Accepted",
        medicationManagementPermission: true,
      });

      if (!link) {
        return res.status(403).json({
          success: false,
          message: "Patient has not allowed medication management.",
        });
      }

      const {
        medicationName,
        medicationForm,
        topicalDosage,
        dosage,
        frequency,
        timing,
        timingOffsetMinutes,
        reminderTimes,
        startDate,
        weeklyDay,
        endDate,
        instructions,
      } = req.body || {};

      // 3. Validate required fields
      const validForms = [
        "Tablet",
        "Capsule",
        "Injection",
        "Cream/Ointment",
        "Inhaler",
        "Eye Drops",
        "Ear Drops",
        "Liquid/Syrup",
        "Patch",
        "Suppository",
        "Other",
      ];

      if (!validForms.includes(medicationForm)) {
        return res.status(400).json({
          success: false,
          message: "Please select a valid medication form.",
        });
      }

      if (
        typeof medicationName !== "string" ||
        !medicationName.trim() ||
        typeof dosage !== "string" ||
        !dosage.trim() ||
        typeof frequency !== "string" ||
        !frequency.trim() ||
        typeof timing !== "string" ||
        !timing.trim() ||
        !startDate
      ) {
        return res.status(400).json({
          success: false,
          message: "Please complete all required medication fields.",
        });
      }

      const cleanName = medicationName
        .trim()
        .replace(/\s+/g, " ");

      const cleanFrequency = frequency.trim();
      const cleanTiming = timing.trim();

      // 4. PREVENT DUPLICATE MEDICATION NAMES
      const normalizeName = (value) =>
        String(value || "")
          .normalize("NFKC")
          .trim()
          .replace(/\s+/g, " ")
          .toLowerCase();

      const previousNames = await MedicationModel.find({
        userEmail: patientEmail,
      }).select("medicationName");

      const duplicateExists = previousNames.some(
        (item) =>
          normalizeName(item.medicationName) ===
          normalizeName(cleanName)
      );

      if (duplicateExists) {
        return res.status(409).json({
          success: false,
          message:
            "This medication is already added. Please edit the existing medication instead.",
        });
      }

      // 5. Check medication form against Oman dataset
      const matchingMedications = omanMedications.filter(
        (entry) =>
          normalizeName(entry.tradeName) ===
          normalizeName(cleanName)
      );

      const formKeywords = {
        Tablet: ["tablet"],
        Capsule: ["capsule"],
        Injection: ["injection", "injectable"],
        "Cream/Ointment": ["cream", "ointment"],
        Inhaler: ["inhaler"],
        "Eye Drops": ["ophthalmic", "eye drop"],
        "Ear Drops": ["otic", "ear drop"],
        "Liquid/Syrup": [
          "syrup",
          "oral liquid",
          "oral solution",
        ],
        Patch: ["patch"],
        Suppository: ["suppository"],
      };

      const recognizedForms = new Set();

      for (const entry of matchingMedications) {
        const form = String(
          entry.dosageForm || entry.form || ""
        ).toLowerCase();

        for (const [formName, keywords] of Object.entries(
          formKeywords
        )) {
          if (keywords.some((word) => form.includes(word))) {
            recognizedForms.add(formName);
          }
        }
      }

      if (
        recognizedForms.size > 0 &&
        !recognizedForms.has(medicationForm)
      ) {
        return res.status(400).json({
          success: false,
          message:
            "Invalid medication form for the selected Oman dataset medicine.",
        });
      }

      // 6. Validate dosage and units
      const unitsByForm = {
        Tablet: ["tablet", "tablets", "mg", "mcg", "iu"],
        Capsule: ["capsule", "capsules", "mg", "mcg", "iu"],
        Injection: ["units", "ml", "mg", "mcg"],
        "Cream/Ointment": [
          "g",
          "mg",
          "application",
          "applications",
        ],
        Inhaler: ["puff", "puffs"],
        "Eye Drops": ["drop", "drops"],
        "Ear Drops": ["drop", "drops"],
        "Liquid/Syrup": ["ml", "mg"],
        Patch: ["patch", "patches"],
        Suppository: ["suppository", "suppositories"],
        Other: [
          "mg", "g", "mcg", "ml", "units",
          "tablet", "tablets",
          "capsule", "capsules",
          "drop", "drops",
          "puff", "puffs",
          "patch", "patches",
          "application", "applications",
          "suppository", "suppositories",
        ],
      };

      const dosageMatch = dosage.trim().match(
        /^(\d+(?:\.\d+)?)\s+([a-zA-Z]+)$/
      );

      const amount = dosageMatch
        ? Number(dosageMatch[1])
        : NaN;

      const unit = dosageMatch?.[2].toLowerCase();

      if (
        !Number.isFinite(amount) ||
        amount <= 0 ||
        !unitsByForm[medicationForm].includes(unit)
      ) {
        return res.status(400).json({
          success: false,
          message:
            "Please enter a valid dosage amount and unit for the medication form.",
        });
      }

      // 7. Validate timing offset
      let offset = Number(timingOffsetMinutes ?? 0);

      if (!Number.isFinite(offset) || offset < 0) {
        return res.status(400).json({
          success: false,
          message: "Please enter a valid timing offset.",
        });
      }

      if (cleanTiming === "With Meal") {
        offset = 0;
      }

      // 8. Parse reminder times
      let parsedReminderTimes = reminderTimes;

      if (typeof parsedReminderTimes === "string") {
        try {
          parsedReminderTimes = JSON.parse(
            parsedReminderTimes
          );
        } catch {
          return res.status(400).json({
            success: false,
            message: "Reminder times are not formatted correctly.",
          });
        }
      }

      if (!Array.isArray(parsedReminderTimes)) {
        return res.status(400).json({
          success: false,
          message: "Reminder times must be an array.",
        });
      }

      parsedReminderTimes = parsedReminderTimes.map(
        (value) =>
          typeof value === "string"
            ? value.trim()
            : value
      );

      // 9. Validate frequency and schedule
      const schedule = validateMedicationSchedule(
        cleanFrequency,
        parsedReminderTimes
      );

      if (!schedule.valid) {
        return res.status(400).json({
          success: false,
          message: schedule.message,
        });
      }

      // 10. Validate weekly days
      const weekdays = [
        "Sunday",
        "Monday",
        "Tuesday",
        "Wednesday",
        "Thursday",
        "Friday",
        "Saturday",
      ];

      let parsedWeeklyDays = [];

      if (cleanFrequency === "Weekly") {
        try {
          if (Array.isArray(weeklyDay)) {
            parsedWeeklyDays = weeklyDay;
          } else if (
            typeof weeklyDay === "string" &&
            weeklyDay.trim()
          ) {
            const value = weeklyDay.trim();

            parsedWeeklyDays = value.startsWith("[")
              ? JSON.parse(value)
              : [value];
          }
        } catch {
          return res.status(400).json({
            success: false,
            message: "Weekly days are not formatted correctly.",
          });
        }

        if (
          !Array.isArray(parsedWeeklyDays) ||
          parsedWeeklyDays.length === 0 ||
          parsedWeeklyDays.some(
            (day) => !weekdays.includes(day)
          ) ||
          new Set(parsedWeeklyDays).size !==
            parsedWeeklyDays.length
        ) {
          return res.status(400).json({
            success: false,
            message:
              "Please select valid, non-duplicate weekly days.",
          });
        }
      } else if (
        weeklyDay != null &&
        weeklyDay !== "" &&
        !(
          Array.isArray(weeklyDay) &&
          weeklyDay.length === 0
        )
      ) {
        return res.status(400).json({
          success: false,
          message:
            "Weekly days are only allowed for weekly medications.",
        });
      }

      // 11. Validate dates
      const validDate = (value) =>
        typeof value === "string" &&
        /^\d{4}-\d{2}-\d{2}$/.test(value) &&
        !Number.isNaN(Date.parse(value)) &&
        new Date(value).toISOString().slice(0, 10) ===
          value;

      if (
        !validDate(startDate) ||
        (endDate && !validDate(endDate))
      ) {
        return res.status(400).json({
          success: false,
          message: "Please enter valid medication dates.",
        });
      }

      if (endDate && endDate < startDate) {
        return res.status(400).json({
          success: false,
          message:
            "End date cannot be earlier than start date.",
        });
      }

      // 12. Save medication to the selected patient
      const catalogEntry = matchingMedications[0];

      const medication = new MedicationModel({
        userEmail: patientEmail,
        medicationName: cleanName,
        medicationCatalogId:
          catalogEntry?.id ||
          catalogEntry?.registrationNumber ||
          "",
        activeIngredient1:
          catalogEntry?.activeIngredient1 ||
          catalogEntry?.activeIngredient1Raw ||
          "",
        activeIngredient2:
          catalogEntry?.activeIngredient2 ||
          catalogEntry?.activeIngredient2Raw ||
          "",
        medicationForm,
        topicalDosage:
          medicationForm === "Cream/Ointment"
            ? String(topicalDosage || "").trim()
            : "",
        dosage: dosage.trim(),
        frequency: cleanFrequency,
        timing: cleanTiming,
        timingOffsetMinutes: offset,
        reminderTimes: parsedReminderTimes,
        startDate: new Date(startDate),
        weeklyDay:
          cleanFrequency === "Weekly"
            ? parsedWeeklyDays
            : [],
        endDate: endDate
          ? new Date(endDate)
          : null,
        isActive: true,
        instructions:
          typeof instructions === "string"
            ? instructions.trim()
            : "",
        prescriptionImage: req.file
          ? `/uploads/${req.file.filename}`
          : "",
      });

      await medication.save();

      return res.status(201).json({
        success: true,
        message: "Medication added successfully.",
        medication,
      });

    } catch (error) {
      console.error(
        "Caregiver Add Medication Error:",
        error
      );

      return res.status(500).json({
        success: false,
        message: "Unable to add medication.",
      });
    }
  }
);


async function generateTodayDosesForPatient(patient, today) {
  const userEmail = patient.email;

const dailyRoutine =
        patient.dailyRoutine || {};

      // Convert HH:MM into minutes
      const timeToMinutes = (timeString) => {
        if (!timeString) {
          return null;
        }

        const [hours, minutes] =
          timeString
            .split(":")
            .map(Number);

        return hours * 60 + minutes;
      };

      // Convert total minutes back into HH:MM
      const minutesToTime = (
        totalMinutes
      ) => {
        const minutesInDay =
          24 * 60;

        const normalizedMinutes =
          ((totalMinutes %
            minutesInDay) +
            minutesInDay) %
          minutesInDay;

        const hours = Math.floor(
          normalizedMinutes / 60
        );

        const minutes =
          normalizedMinutes % 60;

        return `${String(hours).padStart(
          2,
          "0"
        )}:${String(minutes).padStart(
          2,
          "0"
        )}`;
      };

      // Calculate a reminder time from meal rules

      const medications =
        await MedicationModel.find({
          userEmail,
          isActive: true,
          startDate: {
            $lte: new Date(
              `${today}T23:59:59.999Z`
            ),
          },
        });

      let createdCount = 0;

      for (const medication of medications) {

        const todayDate = new Date(`${today}T12:00:00Z`);

        // Do not automatically schedule as-needed medication
        if (medication.frequency === "As needed") {
          continue;
        }

        // Do not schedule medication after its end date
        if (medication.endDate) {
          const endDateString = new Date(medication.endDate)
            .toISOString()
            .split("T")[0];

          if (today > endDateString) {
            continue;
          }
        }

        const customDateFrequency =
          /^Every ([1-9]\d*) (days?|weeks?)$/.exec(
            medication.frequency
          );

        if (customDateFrequency) {
          const interval = Number(customDateFrequency[1]);
          const unit = customDateFrequency[2];

          const intervalDays =
            unit.startsWith("week")
              ? interval * 7
              : interval;

          const startDay = Date.parse(
            new Date(medication.startDate)
              .toISOString()
              .slice(0, 10) + "T00:00:00Z"
          );

          const todayDay = Date.parse(today + "T00:00:00Z");

          const daysSinceStart =
            Math.round((todayDay - startDay) / 86400000);

          if (
            daysSinceStart < 0 ||
            daysSinceStart % intervalDays !== 0
          ) {
            continue;
          }
        }


        // Weekly medication: schedule on any selected weekday
        if (medication.frequency === "Weekly") {
          const weekdays = [
            "Sunday",
            "Monday",
            "Tuesday",
            "Wednesday",
            "Thursday",
            "Friday",
            "Saturday",
          ];

          const todayWeekday = weekdays[todayDate.getUTCDay()];

          const selectedDays = Array.isArray(medication.weeklyDay)
            ? medication.weeklyDay
            : medication.weeklyDay
              ? [medication.weeklyDay]
              : [];

          if (!selectedDays.includes(todayWeekday)) {
            continue;
          }
        }


        let scheduledTimes = [
          ...(medication.reminderTimes ||
            []),
        ];



        // Wake-time reminder
        if (
          medication.timing === "At Wake Time" &&
          dailyRoutine.wakeTime &&
          medication.reminderTimes?.length === 1
        ) {
          if (
            scheduledTimes.length > 0
          ) {
            scheduledTimes[0] =
              dailyRoutine.wakeTime;
          } else {
            scheduledTimes = [
              dailyRoutine.wakeTime,
            ];
          }
        }

        // Remove duplicate times
        scheduledTimes = [
          ...new Set(
            scheduledTimes.filter(
              Boolean
            )
          ),
        ];

        for (const scheduledTime of scheduledTimes) {
          const result =
            await DoseRecordModel.updateOne(
              {
                medicationId:
                  medication._id,
                userEmail,
                scheduledDate: today,
                scheduledTime,
              },
              {
                $setOnInsert: {
                  medicationId:
                    medication._id,

                  userEmail,

                  medicationName:
                    medication.medicationName,

                  dosage:
                    medication.dosage,

                  scheduledDate: today,

                  scheduledTime,

                  status: "Upcoming",
                },
              },
              {
                upsert: true,
              }
            );

          if (
            result.upsertedCount > 0
          ) {
            createdCount += 1;
          }
        }
      }

  return createdCount;
}


app.post(
  "/patient/generate-today-doses",
  async (req, res) => {
    try {
      const { userEmail } = req.body;

      if (!userEmail) {
        return res.status(400).send({
          success: false,
          message: "Patient email is required.",
        });
      }

const today = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Muscat",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
}).format(new Date());

      // Get the patient's saved daily routine
      const patient = await UserModel.findOne({
        email: userEmail,
        role: "patient",
      });

      if (!patient) {
        return res.status(404).send({
          success: false,
          message: "Patient account not found.",
        });
      }

      const createdCount =
  await generateTodayDosesForPatient(patient, today);

      res.send({
        success: true,
        message:
          "Today’s doses are ready.",
        createdCount,
      });
    } catch (error) {
      console.error(
        "Generate today doses error:",
        error
      );

      res.status(500).send({
        success: false,
        message:
          "Unable to prepare today’s medication schedule.",
      });
    }
  }
);

app.get(
  "/patient/daily-report/:email",
  async (req, res) => {
    try {
      const { email } = req.params;

      const today = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Muscat",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(new Date());

      const doses =
        await DoseRecordModel.find({
          userEmail: email,
          scheduledDate: today,
        }).sort({
          scheduledTime: 1,
        });

      const total = doses.length;

      const taken = doses.filter(
        (dose) =>
          dose.status === "Taken"
      ).length;

      const missed = doses.filter(
        (dose) =>
          dose.status === "Missed"
      ).length;

      const skipped = doses.filter(
        (dose) =>
          dose.status === "Skipped"
      ).length;

      const upcoming = doses.filter(
        (dose) =>
          dose.status === "Upcoming"
      ).length;

      const completedDoses =
        taken + missed + skipped;

      const adherenceRate =
        completedDoses > 0
          ? Math.round(
            (taken /
              completedDoses) *
            100
          )
          : 0;

      res.send({
        success: true,

        report: {
          date: today,
          total,
          taken,
          missed,
          skipped,
          upcoming,
          adherenceRate,
          doses,
        },
      });
    } catch (error) {
      console.error(
        "Daily report error:",
        error
      );

      res.status(500).send({
        success: false,
        message:
          "Unable to generate daily report.",
      });
    }
  }
);

app.get(
  "/patient/weekly-report/:email",
  async (req, res) => {
    try {
      const { email } = req.params;

      const endDate =
        new Date();

      const startDate =
        new Date();

      startDate.setDate(
        endDate.getDate() - 6
      );

      const formatDate = (date) =>
        date
          .toISOString()
          .split("T")[0];

      const startDateString =
        formatDate(startDate);

      const endDateString =
        formatDate(endDate);

      const doses =
        await DoseRecordModel.find({
          userEmail: email,

          scheduledDate: {
            $gte: startDateString,
            $lte: endDateString,
          },
        }).sort({
          scheduledDate: 1,
          scheduledTime: 1,
        });

      const total =
        doses.length;

      const taken =
        doses.filter(
          (dose) =>
            dose.status ===
            "Taken"
        ).length;

      const missed =
        doses.filter(
          (dose) =>
            dose.status ===
            "Missed"
        ).length;

      const skipped =
        doses.filter(
          (dose) =>
            dose.status ===
            "Skipped"
        ).length;

      const upcoming =
        doses.filter(
          (dose) =>
            dose.status ===
            "Upcoming"
        ).length;

      const completedDoses =
        taken +
        missed +
        skipped;

      const adherenceRate =
        completedDoses > 0
          ? Math.round(
            (taken /
              completedDoses) *
            100
          )
          : 0;

      const dailyBreakdown = [];

      for (
        let index = 0;
        index < 7;
        index++
      ) {
        const currentDate =
          new Date(startDate);

        currentDate.setDate(
          startDate.getDate() +
          index
        );

        const dateString =
          formatDate(
            currentDate
          );

        const dayDoses =
          doses.filter(
            (dose) =>
              dose.scheduledDate ===
              dateString
          );

        const dayTaken =
          dayDoses.filter(
            (dose) =>
              dose.status ===
              "Taken"
          ).length;

        const dayMissed =
          dayDoses.filter(
            (dose) =>
              dose.status ===
              "Missed"
          ).length;

        const daySkipped =
          dayDoses.filter(
            (dose) =>
              dose.status ===
              "Skipped"
          ).length;

        const dayCompleted =
          dayTaken +
          dayMissed +
          daySkipped;

        const dayAdherence =
          dayCompleted > 0
            ? Math.round(
              (dayTaken /
                dayCompleted) *
              100
            )
            : 0;

        dailyBreakdown.push({
          date: dateString,

          dayName:
            currentDate.toLocaleDateString(
              "en-US",
              {
                weekday:
                  "short",
              }
            ),

          taken:
            dayTaken,

          missed:
            dayMissed,

          skipped:
            daySkipped,

          total:
            dayDoses.length,

          adherenceRate:
            dayAdherence,
        });
      }

      res.send({
        success: true,

        report: {
          startDate:
            startDateString,

          endDate:
            endDateString,

          total,
          taken,
          missed,
          skipped,
          upcoming,
          adherenceRate,
          dailyBreakdown,
          doses,
        },
      });
    } catch (error) {
      console.error(
        "Weekly report error:",
        error
      );

      res.status(500).send({
        success: false,

        message:
          "Unable to generate weekly report.",
      });
    }
  }
);

app.get(
  "/patient/monthly-report/:email",
  async (req, res) => {
    try {
      const { email } = req.params;

      const now =
        new Date();

      const year =
        now.getFullYear();

      const month =
        now.getMonth();

      const startDate =
        new Date(
          year,
          month,
          1
        );

      const endDate =
        new Date(
          year,
          month + 1,
          0
        );


      const formatDate = (date) => {
        const year = date.getFullYear();

        const month = String(
          date.getMonth() + 1
        ).padStart(2, "0");

        const day = String(
          date.getDate()
        ).padStart(2, "0");

        return `${year}-${month}-${day}`;
      };


      const startDateString =
        formatDate(startDate);

      const endDateString =
        formatDate(endDate);

      console.log("MONTHLY REPORT DATE CHECK:", {
        startDateString,
        endDateString,
      });


      const doses =
        await DoseRecordModel.find({
          userEmail: email,

          scheduledDate: {
            $gte:
              startDateString,

            $lte:
              endDateString,
          },
        }).sort({
          scheduledDate: 1,
          scheduledTime: 1,
        });

      const total =
        doses.length;

      const taken =
        doses.filter(
          (dose) =>
            dose.status ===
            "Taken"
        ).length;

      const missed =
        doses.filter(
          (dose) =>
            dose.status ===
            "Missed"
        ).length;

      const skipped =
        doses.filter(
          (dose) =>
            dose.status ===
            "Skipped"
        ).length;

      const upcoming =
        doses.filter(
          (dose) =>
            dose.status ===
            "Upcoming"
        ).length;

      const completedDoses =
        taken +
        missed +
        skipped;

      const adherenceRate =
        completedDoses > 0
          ? Math.round(
            (taken /
              completedDoses) *
            100
          )
          : 0;

      const dailyBreakdown = [];

      const daysInMonth =
        endDate.getDate();

      for (
        let day = 1;
        day <= daysInMonth;
        day++
      ) {
        const currentDate =
          new Date(
            year,
            month,
            day
          );

        const dateString =
          formatDate(
            currentDate
          );

        const dayDoses =
          doses.filter(
            (dose) =>
              dose.scheduledDate ===
              dateString
          );

        const dayTaken =
          dayDoses.filter(
            (dose) =>
              dose.status ===
              "Taken"
          ).length;

        const dayMissed =
          dayDoses.filter(
            (dose) =>
              dose.status ===
              "Missed"
          ).length;

        const daySkipped =
          dayDoses.filter(
            (dose) =>
              dose.status ===
              "Skipped"
          ).length;

        const dayUpcoming =
          dayDoses.filter(
            (dose) =>
              dose.status ===
              "Upcoming"
          ).length;

        const dayCompleted =
          dayTaken +
          dayMissed +
          daySkipped;

        const dayAdherence =
          dayCompleted > 0
            ? Math.round(
              (dayTaken /
                dayCompleted) *
              100
            )
            : 0;

        dailyBreakdown.push({
          date:
            dateString,

          dayNumber:
            day,

          dayName:
            currentDate
              .toLocaleDateString(
                "en-US",
                {
                  weekday:
                    "short",
                }
              ),

          taken:
            dayTaken,

          missed:
            dayMissed,

          skipped:
            daySkipped,

          upcoming:
            dayUpcoming,

          total:
            dayDoses.length,

          adherenceRate:
            dayAdherence,
        });
      }

      res.send({
        success: true,

        report: {
          month:
            now.toLocaleDateString(
              "en-US",
              {
                month:
                  "long",
                year:
                  "numeric",
              }
            ),

          startDate:
            startDateString,

          endDate:
            endDateString,

          total,
          taken,
          missed,
          skipped,
          upcoming,
          adherenceRate,

          dailyBreakdown,

          doses,
        },
      });
    } catch (error) {
      console.error(
        "Monthly report error:",
        error
      );

      res.status(500).send({
        success: false,

        message:
          "Unable to generate monthly report.",
      });
    }
  }
);

app.get(
  "/caregiver/patient-daily-report/:caregiverEmail/:patientEmail",
  async (req, res) => {
    try {
      const {
        caregiverEmail,
        patientEmail,
      } = req.params;

      const currentUser = await UserModel.findOne({
        email: caregiverEmail,
        role: "caregiver",
      }).select("email role");

      if (
        !currentUser ||
        currentUser.role !== "caregiver" ||
        currentUser.email.toLowerCase() !== caregiverEmail.toLowerCase()
      ) {
        return res.status(403).json({
          success: false,
          message: "Unauthorized report access.",
        });
      }

      const acceptedLink =
        await CaregiverLinkModel.findOne({
          caregiverEmail: currentUser.email,
          patientEmail,
          status: "Accepted",
        });

      if (!acceptedLink) {
        return res.status(403).send({
          success: false,
          message:
            "You do not have permission to view this patient's report.",
        });
      }

      const today =
        new Date()
          .toISOString()
          .split("T")[0];

      const doses =
        await DoseRecordModel.find({
          userEmail:
            patientEmail,
          scheduledDate:
            today,
        }).sort({
          scheduledTime: 1,
        });

      const total =
        doses.length;

      const taken =
        doses.filter(
          (dose) =>
            dose.status ===
            "Taken"
        ).length;

      const missed =
        doses.filter(
          (dose) =>
            dose.status ===
            "Missed"
        ).length;

      const skipped =
        doses.filter(
          (dose) =>
            dose.status ===
            "Skipped"
        ).length;

      const upcoming =
        doses.filter(
          (dose) =>
            dose.status ===
            "Upcoming"
        ).length;

      const completedDoses =
        taken +
        missed +
        skipped;

      const adherenceRate =
        completedDoses > 0
          ? Math.round(
            (taken /
              completedDoses) *
            100
          )
          : 0;

      return res.send({
        success: true,

        report: {
          date: today,
          total,
          taken,
          missed,
          skipped,
          upcoming,
          adherenceRate,
          doses,
        },
      });
    } catch (error) {
      console.error(
        "Caregiver daily report error:",
        error
      );

      return res.status(500).send({
        success: false,
        message:
          "Unable to generate patient daily report.",
      });
    }
  }
);

app.get(
  "/caregiver/patient-weekly-report/:caregiverEmail/:patientEmail",
  async (req, res) => {
    try {
      const {
        caregiverEmail,
        patientEmail,
      } = req.params;

      const currentUser = await UserModel.findOne({
        email: caregiverEmail.trim().toLowerCase(),
        role: "caregiver",
      }).select("email role");
      if (
        !currentUser ||
        currentUser.role !== "caregiver" ||
        currentUser.email.toLowerCase() !== caregiverEmail.toLowerCase()
      ) {
        return res.status(403).json({
          success: false,
          message: "Unauthorized report access.",
        });
      }

      const acceptedLink =
        await CaregiverLinkModel.findOne({
          caregiverEmail: currentUser.email,
          patientEmail,
          status: "Accepted",
        });

      if (!acceptedLink) {
        return res.status(403).send({
          success: false,
          message:
            "You do not have permission to view this patient's report.",
        });
      }

      const endDate =
        new Date();

      const startDate =
        new Date();

      startDate.setDate(
        endDate.getDate() - 6
      );

      const formatDate = (
        date
      ) =>
        date
          .toISOString()
          .split("T")[0];

      const startDateString =
        formatDate(
          startDate
        );

      const endDateString =
        formatDate(
          endDate
        );

      const doses =
        await DoseRecordModel.find({
          userEmail:
            patientEmail,

          scheduledDate: {
            $gte:
              startDateString,

            $lte:
              endDateString,
          },
        }).sort({
          scheduledDate: 1,
          scheduledTime: 1,
        });

      const total =
        doses.length;

      const taken =
        doses.filter(
          (dose) =>
            dose.status ===
            "Taken"
        ).length;

      const missed =
        doses.filter(
          (dose) =>
            dose.status ===
            "Missed"
        ).length;

      const skipped =
        doses.filter(
          (dose) =>
            dose.status ===
            "Skipped"
        ).length;

      const upcoming =
        doses.filter(
          (dose) =>
            dose.status ===
            "Upcoming"
        ).length;

      const completedDoses =
        taken +
        missed +
        skipped;

      const adherenceRate =
        completedDoses > 0
          ? Math.round(
            (taken /
              completedDoses) *
            100
          )
          : 0;

      const dailyBreakdown =
        [];

      for (
        let index = 0;
        index < 7;
        index++
      ) {
        const currentDate =
          new Date(
            startDate
          );

        currentDate.setDate(
          startDate.getDate() +
          index
        );

        const dateString =
          formatDate(
            currentDate
          );

        const dayDoses =
          doses.filter(
            (dose) =>
              dose.scheduledDate ===
              dateString
          );

        const dayTaken =
          dayDoses.filter(
            (dose) =>
              dose.status ===
              "Taken"
          ).length;

        const dayMissed =
          dayDoses.filter(
            (dose) =>
              dose.status ===
              "Missed"
          ).length;

        const daySkipped =
          dayDoses.filter(
            (dose) =>
              dose.status ===
              "Skipped"
          ).length;

        const dayUpcoming =
          dayDoses.filter(
            (dose) =>
              dose.status ===
              "Upcoming"
          ).length;

        const dayCompleted =
          dayTaken +
          dayMissed +
          daySkipped;

        const dayAdherence =
          dayCompleted > 0
            ? Math.round(
              (dayTaken /
                dayCompleted) *
              100
            )
            : 0;

        dailyBreakdown.push({
          date:
            dateString,

          dayName:
            currentDate.toLocaleDateString(
              "en-US",
              {
                weekday:
                  "short",
              }
            ),

          taken:
            dayTaken,

          missed:
            dayMissed,

          skipped:
            daySkipped,

          upcoming:
            dayUpcoming,

          total:
            dayDoses.length,

          adherenceRate:
            dayAdherence,
        });
      }

      return res.send({
        success: true,

        report: {
          startDate:
            startDateString,

          endDate:
            endDateString,

          total,
          taken,
          missed,
          skipped,
          upcoming,
          adherenceRate,
          dailyBreakdown,
          doses,
        },
      });
    } catch (error) {
      console.error(
        "Caregiver weekly report error:",
        error
      );

      return res.status(500).send({
        success: false,
        message:
          "Unable to generate patient weekly report.",
      });
    }
  }
);


app.get(
  "/caregiver/patient-monthly-report/:caregiverEmail/:patientEmail",
  async (req, res) => {
    try {
      const {
        caregiverEmail,
        patientEmail,
      } = req.params;

      const currentUser = await UserModel.findOne({
        email: caregiverEmail.trim().toLowerCase(),
        role: "caregiver",
      }).select("email role");

      if (
        !currentUser ||
        currentUser.role !== "caregiver" ||
        currentUser.email.toLowerCase() !== caregiverEmail.toLowerCase()
      ) {
        return res.status(403).json({
          success: false,
          message: "Unauthorized report access.",
        });
      }

      const acceptedLink =
        await CaregiverLinkModel.findOne({
          caregiverEmail: currentUser.email,
          patientEmail,
          status: "Accepted",
        });

      if (!acceptedLink) {
        return res.status(403).send({
          success: false,
          message:
            "You do not have permission to view this patient's report.",
        });
      }

      const now =
        new Date();

      const year =
        now.getFullYear();

      const month =
        now.getMonth();

      const startDate =
        new Date(
          year,
          month,
          1
        );

      const endDate =
        new Date(
          year,
          month + 1,
          0
        );

      const formatDate = (
        date
      ) =>
        date
          .toISOString()
          .split("T")[0];

      const startDateString =
        formatDate(
          startDate
        );

      const endDateString =
        formatDate(
          endDate
        );

      const doses =
        await DoseRecordModel.find({
          userEmail:
            patientEmail,

          scheduledDate: {
            $gte:
              startDateString,

            $lte:
              endDateString,
          },
        }).sort({
          scheduledDate: 1,
          scheduledTime: 1,
        });

      const total =
        doses.length;

      const taken =
        doses.filter(
          (dose) =>
            dose.status ===
            "Taken"
        ).length;

      const missed =
        doses.filter(
          (dose) =>
            dose.status ===
            "Missed"
        ).length;

      const skipped =
        doses.filter(
          (dose) =>
            dose.status ===
            "Skipped"
        ).length;

      const upcoming =
        doses.filter(
          (dose) =>
            dose.status ===
            "Upcoming"
        ).length;

      const completedDoses =
        taken +
        missed +
        skipped;

      const adherenceRate =
        completedDoses > 0
          ? Math.round(
            (taken /
              completedDoses) *
            100
          )
          : 0;

      const dailyBreakdown =
        [];

      const daysInMonth =
        endDate.getDate();

      for (
        let day = 1;
        day <= daysInMonth;
        day++
      ) {
        const currentDate =
          new Date(
            year,
            month,
            day
          );

        const dateString =
          formatDate(
            currentDate
          );

        const dayDoses =
          doses.filter(
            (dose) =>
              dose.scheduledDate ===
              dateString
          );

        const dayTaken =
          dayDoses.filter(
            (dose) =>
              dose.status ===
              "Taken"
          ).length;

        const dayMissed =
          dayDoses.filter(
            (dose) =>
              dose.status ===
              "Missed"
          ).length;

        const daySkipped =
          dayDoses.filter(
            (dose) =>
              dose.status ===
              "Skipped"
          ).length;

        const dayUpcoming =
          dayDoses.filter(
            (dose) =>
              dose.status ===
              "Upcoming"
          ).length;

        const dayCompleted =
          dayTaken +
          dayMissed +
          daySkipped;

        const dayAdherence =
          dayCompleted > 0
            ? Math.round(
              (dayTaken /
                dayCompleted) *
              100
            )
            : 0;

        dailyBreakdown.push({
          date:
            dateString,

          dayNumber:
            day,

          dayName:
            currentDate.toLocaleDateString(
              "en-US",
              {
                weekday:
                  "short",
              }
            ),

          taken:
            dayTaken,

          missed:
            dayMissed,

          skipped:
            daySkipped,

          upcoming:
            dayUpcoming,

          total:
            dayDoses.length,

          adherenceRate:
            dayAdherence,
        });
      }

      return res.send({
        success: true,

        report: {
          month:
            now.toLocaleDateString(
              "en-US",
              {
                month:
                  "long",
                year:
                  "numeric",
              }
            ),

          startDate:
            startDateString,

          endDate:
            endDateString,

          total,
          taken,
          missed,
          skipped,
          upcoming,
          adherenceRate,
          dailyBreakdown,
          doses,
        },
      });
    } catch (error) {
      console.error(
        "Caregiver monthly report error:",
        error
      );

      return res.status(500).send({
        success: false,
        message:
          "Unable to generate patient monthly report.",
      });
    }
  }
);


 // Patient Medication History
app.get("/patient/medication-history/:userEmail", async (req, res) => {
  try {
    const userEmail = decodeURIComponent(req.params.userEmail)
      .trim()
      .toLowerCase();

    const { from, to, status, search } = req.query;

    if (!userEmail) {
      return res.status(400).json({
        success: false,
        message: "Patient email is required.",
      });
    }

    const dateFormat = /^\d{4}-\d{2}-\d{2}$/;

    if (
      (from && !dateFormat.test(from)) ||
      (to && !dateFormat.test(to)) ||
      (from && to && from > to)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid date range.",
      });
    }

    const todayParts = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Muscat",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(new Date());

    const part = (type) =>
      todayParts.find((item) => item.type === type)?.value;

    const today = `${part("year")}-${part("month")}-${part("day")}`;

    const filter = {
      userEmail,
      status: { $in: ["Taken", "Missed", "Skipped"] },
      scheduledDate: {
        $lte: to && to < today ? to : today,
      },
    };

    if (from) {
      filter.scheduledDate.$gte = from;
    }

    if (
      status &&
      ["Taken", "Missed", "Skipped"].includes(status)
    ) {
      filter.status = status;
    }

    if (search?.trim()) {
      const escapedSearch = search.trim().replace(
        /[.*+?^${}()|[\]\\]/g,
        "\\$&"
      );

      filter.medicationName = {
        $regex: escapedSearch,
        $options: "i",
      };
    }

    const history = await DoseRecordModel.find(filter)
      .select(
        "medicationId medicationName dosage scheduledDate scheduledTime status"
      )
      .sort({
        scheduledDate: -1,
        scheduledTime: -1,
      })
      .lean();

    return res.json({
      success: true,
      history,
      total: history.length,
    });
  } catch (error) {
    console.error("Medication history error:", error);

    return res.status(500).json({
      success: false,
      history: [],
      message: "Unable to load medication history.",
    });
  }
});


app.get(
  "/patient/today-doses/:userEmail",
  async (req, res) => {
    try {
      const userEmail = decodeURIComponent(
        req.params.userEmail
      );


      const today = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Muscat",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(new Date());


      // Get today's doses
      const doses =
        await DoseRecordModel.find({
          userEmail,
          scheduledDate: today,
        }).sort({
          scheduledTime: 1,
        });

      res.send({
        success: true,
        doses,
      });
    } catch (error) {
      console.error(
        "Fetch today doses error:",
        error
      );

      res.status(500).send({
        success: false,
        doses: [],
        message:
          "Unable to load today's medications.",
      });
    }
  }
);

app.put(
  "/patient/dose/:doseId/status",
  async (req, res) => {
    try {
      const { doseId } = req.params;
      const { userEmail, status } = req.body;

      if (!userEmail) {
        return res.status(400).send({
          success: false,
          message: "Patient email is required.",
        });
      }

      const allowedStatuses = [
        "Taken",
        "Skipped",
      ];

      if (!allowedStatuses.includes(status)) {
        return res.status(400).send({
          success: false,
          message: "Invalid dose status.",
        });
      }

      const updatedDose =
        await DoseRecordModel.findOneAndUpdate(
          {
            _id: doseId,
            userEmail,
          },
          {
            $set: {
              status,
              takenAt:
                status === "Taken"
                  ? new Date()
                  : null,
            },
          },
          {
            returnDocument: "after",
            runValidators: true,
          }
        );

      if (!updatedDose) {
        return res.status(404).send({
          success: false,
          message:
            "Dose record not found for this patient.",
        });
      }


let achievementProgress = null;

try {
  achievementProgress = await updatePatientAchievements(
    userEmail
  );
} catch (achievementError) {
  console.error(
    "Achievement update error:",
    achievementError
  );
  // The medication status was already saved.
  // An achievement error must not undo that update.
}

      return res.send({
        success: true,
        message:
          status === "Taken"
            ? "Dose marked as taken."
            : "Dose marked as skipped.",
        dose: updatedDose,
achievementProgress,
      });
    } catch (error) {
      console.error(
        "Update dose status error:",
        error
      );

      return res.status(500).send({
        success: false,
        message:
          "Unable to update the dose: " +
          error.message,
      });
    }
  }
);


/* ======================================
   PATIENT ACHIEVEMENTS
====================================== */

app.get("/patient/achievements/:email", async (req, res) => {
  try {
    const patientEmail = decodeURIComponent(
      req.params.email
    ).trim().toLowerCase();

    if (!patientEmail) {
      return res.status(400).json({
        success: false,
        message: "Patient email is required.",
      });
    }

    const result = await updatePatientAchievements(
      patientEmail
    );

    return res.status(200).json({
      success: true,
      achievements: result.achievements,
      earnedBadges: result.earnedBadges,
      totalBadges: result.totalBadges,
      metrics: result.metrics,
    });

  } catch (error) {
    console.error(
      "Load achievements error:",
      error
    );

    return res.status(
      error.message === "Patient not found." ? 404 : 500
    ).json({
      success: false,
      message: "Unable to load achievements.",
    });
  }
});


app.put("/patient/dose/:doseId/snooze", async (req, res) => {
  try {
    const { doseId } = req.params;
    const userEmail = req.body.userEmail?.trim().toLowerCase();

    if (!userEmail) {
      return res.status(400).send({
        success: false,
        message: "Patient email is required.",
      });
    }

    const dose = await DoseRecordModel.findOne({
      _id: doseId,
      userEmail,
      status: "Upcoming",
    });

    if (!dose) {
      return res.status(404).send({
        success: false,
        message: "Upcoming dose not found.",
      });
    }


    const MAX_SNOOZES = 2;
    const SNOOZE_MINUTES = 5;
    const MISSED_AFTER_MINUTES = 15;

    if ((dose.snoozeCount || 0) >= MAX_SNOOZES) {
      return res.status(400).send({
        success: false,
        message: "Maximum of 2 snoozes reached.",
      });
    }

    const now = new Date();

    const [year, month, day] = dose.scheduledDate
      .split("-")
      .map(Number);

    const [hours, minutes] = dose.scheduledTime
      .split(":")
      .map(Number);

    // Scheduled time in the patient's local timezone
    const scheduledAt = new Date(
  `${dose.scheduledDate}T${dose.scheduledTime}:00+04:00`
);

    const missedDeadline = new Date(
      scheduledAt.getTime() +
      MISSED_AFTER_MINUTES * 60 * 1000
    );

    const snoozedUntil = new Date(
      now.getTime() + SNOOZE_MINUTES * 60 * 1000
    );

    // Never allow Snooze beyond the 15-minute deadline
    if (snoozedUntil >= missedDeadline) {
      return res.status(400).send({
        success: false,
        message:
          "Cannot snooze beyond the medication reminder window.",
      });
    }

    dose.snoozeCount = (dose.snoozeCount || 0) + 1;
    dose.snoozedUntil = snoozedUntil;

    await dose.save();


    return res.send({
      success: true,
      message: "Alarm snoozed for 5 minutes.",
      snoozedUntil,
      dose,
    });
  } catch (error) {
    console.error("Snooze dose error:", error);

    return res.status(500).send({
      success: false,
      message: "Unable to snooze medication alarm.",
    });
  }
});


const markOverdueDosesAsMissed = async (userEmail) => {
  const cutoff = new Date(
    Date.now() - 15 * 60 * 1000
  );

  const cutoffDate = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Muscat",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(cutoff);

  const cutoffTime = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Muscat",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(cutoff);

  const filter = {
    status: "Upcoming",
    ...(userEmail ? { userEmail } : {}),
    $or: [
      {
        scheduledDate: { $lt: cutoffDate },
      },
      {
        scheduledDate: cutoffDate,
        scheduledTime: { $lte: cutoffTime },
      },
    ],
  };

  return await DoseRecordModel.updateMany(filter, {
    $set: {
      status: "Missed",
      snoozedUntil: null,
    },
  });
};


app.get(
  "/patient/dose-notifications/:userEmail",
  async (req, res) => {
    try {
      const userEmail = decodeURIComponent(
        req.params.userEmail
      )
        .trim()
        .toLowerCase();

      const { date, time } = req.query;

      if (!userEmail || !date || !time) {
        return res.status(400).send({
          success: false,
          notifications: [],
          message:
            "Patient email, current date, and current time are required.",
        });
      }

      const timeToMinutes = (timeString) => {
        const [hours, minutes] = timeString
          .split(":")
          .map(Number);

        return hours * 60 + minutes;
      };

      const currentMinutes =
        timeToMinutes(time);

await markOverdueDosesAsMissed(userEmail);

      const todaysDoses =
        await DoseRecordModel.find({
          userEmail,
          scheduledDate: date,

          status: {
            $in: ["Upcoming", "Missed"],
          },

          notificationDismissed: {
            $ne: true,
          },
        }).sort({
          scheduledTime: 1,
        });


      const notifications =
        todaysDoses.filter((dose) => {
          // Missed doses still appear as notifications.
          if (dose.status === "Missed") {
            return true;
          }


          const scheduledMinutes =
            timeToMinutes(
              dose.scheduledTime
            );

          const minutesLate =
            currentMinutes -
            scheduledMinutes;

        return minutesLate >= 0 && minutesLate < 15;
        });

     
const smartSuggestions = [];

try {
  const upcomingDoses = await DoseRecordModel.find({
    userEmail,
    scheduledDate: date,
    status: "Upcoming",
  }).lean();

  const candidates = upcomingDoses.filter((dose) => {
    const minutesUntil =
      timeToMinutes(dose.scheduledTime) - currentMinutes;

    return minutesUntil > 0 && minutesUntil <= 15;
  });

  if (candidates.length > 0) {
    const startDate = new Date(`${date}T00:00:00Z`);

    startDate.setUTCDate(startDate.getUTCDate() - 13);

    const recentMissed = await DoseRecordModel.find({
      userEmail,
      status: "Missed",
      scheduledDate: {
        $gte: startDate.toISOString().slice(0, 10),
        $lte: date,
      },
    })
      .select("medicationId scheduledDate scheduledTime")
      .lean();

    const pastMissed = recentMissed.filter(
      (record) =>
        record.scheduledDate < date ||
        (
          record.scheduledDate === date &&
          timeToMinutes(record.scheduledTime) < currentMinutes
        )
    );

    const ruleTriggered = pastMissed.length >= 5;

    for (const dose of candidates) {
      const minutesUntil =
        timeToMinutes(dose.scheduledTime) - currentMinutes;

      let mlHighRisk = false;

      try {
        const aiResult = await getPatientSmartPrediction(
          userEmail,
          {
            scheduledDate: dose.scheduledDate,
            scheduledTime: dose.scheduledTime,
          }
        );

        mlHighRisk =
          aiResult.ready &&
          aiResult.prediction?.riskLevel === "high";

      } catch (aiError) {
        console.error("Smart ML prediction error:", aiError);
      }


      const repeatedMisses = pastMissed.filter(
        (record) =>
          record.medicationId &&
          dose.medicationId &&
          String(record.medicationId) ===
            String(dose.medicationId) &&
          record.scheduledTime === dose.scheduledTime
      ).length;

      const behaviorBased = repeatedMisses >= 3;
      if (!ruleTriggered && !mlHighRisk && !behaviorBased) {
  continue;
}

      smartSuggestions.push({
        id: `advance:${dose._id}`,
        doseId: dose._id,
        medicationId: dose.medicationId,
        medicationName: dose.medicationName,
        scheduledTime: dose.scheduledTime,
        minutesUntil,

        type: behaviorBased
          ? "behavior-based"
          : "advance-reminder",

        source: mlHighRisk && ruleTriggered
          ? "hybrid"
          : mlHighRisk
            ? "machine-learning"
            : "rule-based",

        experimental: mlHighRisk,

        title: "Let's stay on track today!",
        titleAr: "لنحافظ على انتظامك اليوم!",

        message: behaviorBased
          ? `You've missed several doses scheduled at this time recently. Your next scheduled dose is in ${minutesUntil} minutes.`
          : `Your next scheduled dose is in ${minutesUntil} minutes. Consider getting ready.`,

        messageAr: behaviorBased
          ? `فاتتك عدة جرعات في هذا الموعد مؤخرًا. يحين موعد جرعتك القادمة بعد ${minutesUntil} دقيقة.`
          : `يحين موعد جرعتك القادمة بعد ${minutesUntil} دقيقة. حاول الاستعداد لها.`,
      });
    }
  }
} catch (smartError) {
  console.error("Smart notification engine error:", smartError);
}

// Cached Smart Notifications
try {
  const cachedSuggestions =
    await getCachedSmartNotifications(
      userEmail,
      date
    );

  smartSuggestions.push(...cachedSuggestions);

} catch (smartAnalysisError) {
  console.error(
    "Smart notification analysis error:",
    smartAnalysisError
  );
}

return res.send({
  success: true,
  notifications,
  smartSuggestions,
});

    } catch (error) {
      console.error(
        "Dose notification error:",
        error
      );

      return res.status(500).send({
        success: false,
        notifications: [],
        message:
          "Unable to load medication notifications.",
      });
    }
  }
);

app.put(
  "/patient/dose-notification/:doseId/dismiss",
  async (req, res) => {
    try {
      const { doseId } = req.params;

      const userEmail =
        req.body.userEmail
          ?.trim()
          .toLowerCase();

      if (!userEmail) {
        return res.status(400).send({
          success: false,
          message:
            "Patient email is required.",
        });
      }

      const dose =
        await DoseRecordModel.findOne({
          _id: doseId,
          userEmail,
        });

      if (!dose) {
        return res.status(404).send({
          success: false,
          message:
            "Dose notification not found.",
        });
      }

      dose.notificationDismissed = true;

      await dose.save();

      return res.send({
        success: true,
      });
    } catch (error) {
      console.error(
        "Dismiss dose notification error:",
        error
      );

      return res.status(500).send({
        success: false,
        message:
          "Unable to dismiss notification.",
      });
    }
  }
);

app.get(
  "/caregiver/patient-weekly-report/:caregiverEmail/:patientEmail",
  async (req, res) => {
    try {
      const {
        caregiverEmail,
        patientEmail,
      } = req.params;

      if (
        !caregiverEmail ||
        !patientEmail
      ) {
        return res.status(400).send({
          success: false,
          message:
            "Caregiver and patient emails are required.",
        });
      }

      const caregiver =
        await UserModel.findOne({
          email: caregiverEmail,
          role: "caregiver",
        });

      if (!caregiver) {
        return res.status(404).send({
          success: false,
          message:
            "Caregiver account not found.",
        });
      }

      const patient =
        await UserModel.findOne({
          email: patientEmail,
          role: "patient",
        });

      if (!patient) {
        return res.status(404).send({
          success: false,
          message:
            "Patient account not found.",
        });
      }

      const acceptedLink =
        await CaregiverLinkModel.findOne({
          caregiverEmail,
          patientEmail,
          status: "Accepted",
        });

      if (!acceptedLink) {
        return res.status(403).send({
          success: false,
          message:
            "You do not have permission to view this patient's analytics.",
        });
      }

      const endDate =
        new Date();

      const startDate =
        new Date();

      startDate.setDate(
        endDate.getDate() - 6
      );

      const formatDate = (date) =>
        date
          .toISOString()
          .split("T")[0];

      const startDateString =
        formatDate(startDate);

      const endDateString =
        formatDate(endDate);

      const doses =
        await DoseRecordModel.find({
          userEmail:
            patientEmail,

          scheduledDate: {
            $gte:
              startDateString,

            $lte:
              endDateString,
          },
        }).sort({
          scheduledDate: 1,
          scheduledTime: 1,
        });

      const total =
        doses.length;

      const taken =
        doses.filter(
          (dose) =>
            dose.status ===
            "Taken"
        ).length;

      const missed =
        doses.filter(
          (dose) =>
            dose.status ===
            "Missed"
        ).length;

      const skipped =
        doses.filter(
          (dose) =>
            dose.status ===
            "Skipped"
        ).length;

      const upcoming =
        doses.filter(
          (dose) =>
            dose.status ===
            "Upcoming"
        ).length;

      const completedDoses =
        taken +
        missed +
        skipped;

      const adherenceRate =
        completedDoses > 0
          ? Math.round(
            (taken /
              completedDoses) *
            100
          )
          : 0;

      const dailyBreakdown = [];

      for (
        let index = 0;
        index < 7;
        index++
      ) {
        const currentDate =
          new Date(startDate);

        currentDate.setDate(
          startDate.getDate() +
          index
        );

        const dateString =
          formatDate(
            currentDate
          );

        const dayDoses =
          doses.filter(
            (dose) =>
              dose.scheduledDate ===
              dateString
          );

        const dayTaken =
          dayDoses.filter(
            (dose) =>
              dose.status ===
              "Taken"
          ).length;

        const dayMissed =
          dayDoses.filter(
            (dose) =>
              dose.status ===
              "Missed"
          ).length;

        const daySkipped =
          dayDoses.filter(
            (dose) =>
              dose.status ===
              "Skipped"
          ).length;

        const dayUpcoming =
          dayDoses.filter(
            (dose) =>
              dose.status ===
              "Upcoming"
          ).length;

        const dayCompleted =
          dayTaken +
          dayMissed +
          daySkipped;

        const dayAdherence =
          dayCompleted > 0
            ? Math.round(
              (dayTaken /
                dayCompleted) *
              100
            )
            : 0;

        dailyBreakdown.push({
          date:
            dateString,

          dayName:
            currentDate.toLocaleDateString(
              "en-US",
              {
                weekday:
                  "short",
              }
            ),

          taken:
            dayTaken,

          missed:
            dayMissed,

          skipped:
            daySkipped,

          upcoming:
            dayUpcoming,

          total:
            dayDoses.length,

          adherenceRate:
            dayAdherence,
        });
      }

      return res.send({
        success: true,

        patient: {
          name:
            patient.name,

          email:
            patient.email,

          profilePicture:
            patient.profilepic,
        },

        report: {
          startDate:
            startDateString,

          endDate:
            endDateString,

          total,
          taken,
          missed,
          skipped,
          upcoming,
          adherenceRate,
          dailyBreakdown,
          doses,
        },
      });
    } catch (error) {
      console.error(
        "Caregiver patient analytics error:",
        error
      );

      return res.status(500).send({
        success: false,
        message:
          "Unable to load patient analytics.",
      });
    }
  }
);

app.get(
  "/caregiver/dashboard-data/:caregiverEmail",
  async (req, res) => {
    try {
      const {
        caregiverEmail,
      } = req.params;

      const currentUser = await UserModel.findOne({
        email: caregiverEmail.trim().toLowerCase(),
        role: "caregiver",
      }).select("email role");

      if (
        !currentUser ||
        currentUser.role !== "caregiver" ||
        currentUser.email.toLowerCase() !== caregiverEmail.toLowerCase()
      ) {
        return res.status(403).json({
          success: false,
          message: "Unauthorized dashboard access.",
        });
      }

      const acceptedLinks =
        await CaregiverLinkModel.find({
          caregiverEmail: currentUser.email,
          status: "Accepted",
        });

      const patientEmails =
        acceptedLinks.map(
          (link) =>
            link.patientEmail
        );

      if (
        patientEmails.length === 0
      ) {
        return res.send({
          success: true,

          summary: {
            upcomingCount: 0,
            missedCount: 0,
            adherenceRate: 0,
          },

          doses: [],
        });
      }

      const today =
        new Date()
          .toISOString()
          .split("T")[0];

      const doses =
        await DoseRecordModel.find({
          userEmail: {
            $in: patientEmails,
          },

          scheduledDate:
            today,
        }).sort({
          scheduledTime: 1,
        });

      const upcomingCount =
        doses.filter(
          (dose) =>
            dose.status ===
            "Upcoming"
        ).length;

      const missedCount =
        doses.filter(
          (dose) =>
            dose.status ===
            "Missed"
        ).length;

      const takenCount =
        doses.filter(
          (dose) =>
            dose.status ===
            "Taken"
        ).length;

      const skippedCount =
        doses.filter(
          (dose) =>
            dose.status ===
            "Skipped"
        ).length;

      const completedCount =
        takenCount +
        missedCount +
        skippedCount;

      const adherenceRate =
        completedCount > 0
          ? Math.round(
            (takenCount /
              completedCount) *
            100
          )
          : 0;

          // Weekly medication overview
const weekdays = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

const weekStart = new Date(`${today}T00:00:00Z`);

weekStart.setUTCDate(
  weekStart.getUTCDate() - weekStart.getUTCDay()
);

const weekDates = Array.from({ length: 7 }, (_, index) => {
  const date = new Date(weekStart);
  date.setUTCDate(date.getUTCDate() + index);

  return date.toISOString().split("T")[0];
});

// Retrieve existing records for this week up to today
const weeklyDoses = await DoseRecordModel.find({
  userEmail: { $in: patientEmails },
  scheduledDate: {
    $gte: weekDates[0],
    $lte: today,
  },
}).lean();

// Retrieve active medications
const medications = await MedicationModel.find({
  userEmail: { $in: patientEmails },
  isActive: true,
}).lean();

const linkedPatients = await UserModel.find({
  email: { $in: patientEmails },
  role: "patient",
}).select("email dailyRoutine").lean();

const routines = new Map(
  linkedPatients.map((patient) => [
    patient.email,
    patient.dailyRoutine || {},
  ])
);

// Calculate today's and future scheduled doses
for (const date of weekDates) {
  if (date < today) continue;

  const weekday = weekdays[
    new Date(`${date}T12:00:00Z`).getUTCDay()
  ];

  for (const medication of medications) {
    if (medication.frequency === "As needed") continue;
    if (!medication.startDate) continue;

    const startDate = new Date(medication.startDate)
      .toISOString().slice(0, 10);

    const endDate = medication.endDate
      ? new Date(medication.endDate)
          .toISOString().slice(0, 10)
      : null;

    if (date < startDate) continue;
    if (endDate && date > endDate) continue;

    // Weekly frequency
    if (medication.frequency === "Weekly") {
      const selectedDays = Array.isArray(medication.weeklyDay)
        ? medication.weeklyDay
        : [medication.weeklyDay];

      if (!selectedDays.includes(weekday)) continue;
    }

    // Custom day/week frequency
    const customFrequency =
      /^Every ([1-9]\d*) (days?|weeks?)$/.exec(
        medication.frequency
      );

    if (customFrequency) {
      const interval = Number(customFrequency[1]) *
        (customFrequency[2].startsWith("week") ? 7 : 1);

      const difference =
        (Date.parse(date) - Date.parse(startDate)) / 86400000;

      if (difference % interval !== 0) continue;
    }

    let scheduledTimes = [
      ...(medication.reminderTimes || []),
    ];

    const routine = routines.get(medication.userEmail) || {};

    if (
      medication.timing === "At Wake Time" &&
      routine.wakeTime &&
      scheduledTimes.length === 1
    ) {
      scheduledTimes[0] = routine.wakeTime;
    }

    scheduledTimes = [
      ...new Set(scheduledTimes.filter(Boolean)),
    ];

    for (const scheduledTime of scheduledTimes) {
      const exists = weeklyDoses.some(
        (dose) =>
          String(dose.medicationId) === String(medication._id) &&
          dose.userEmail === medication.userEmail &&
          dose.scheduledDate === date &&
          dose.scheduledTime === scheduledTime
      );

      if (exists) continue;

      weeklyDoses.push({
        _id: `${medication._id}-${date}-${scheduledTime}`,
        medicationId: medication._id,
        userEmail: medication.userEmail,
        medicationName: medication.medicationName,
        dosage: medication.dosage,
        scheduledDate: date,
        scheduledTime,
        status: "Scheduled",
      });
    }
  }
}

weeklyDoses.sort((a, b) =>
  a.scheduledDate.localeCompare(b.scheduledDate) ||
  a.scheduledTime.localeCompare(b.scheduledTime)
);

     return res.send({
  success: true,

  summary: {
    upcomingCount,
    missedCount,
    adherenceRate,
  },

  doses,
  weeklyDoses,
  weekDates,
});

    } catch (error) {
      console.error(
        "Caregiver dashboard data error:",
        error
      );

      return res.status(500).send({
        success: false,

        message:
          "Unable to load caregiver dashboard data.",
      });
    }
  }
);

// registration
app.post("/register", async (req, res) => {
  try {
    if (!["patient", "caregiver"].includes(req.body.role)) {
      return res.status(403).json({
        success: false,
        message: "Only patient and caregiver registration is allowed.",
      });
    }
    const {
      name,
      email,
      phoneNumber,
      password,
      role,
      medicalCondition,
    } = req.body;

    const normalizedEmail = email.trim().toLowerCase();

    const user = await UserModel.findOne({
      email: normalizedEmail,
    });

    if (user) {
      return res.send({
        message: "User Already Exists",
      });
    }

    const hpwd = await bcrypt.hash(password, 10);

    const verificationToken = crypto
      .randomBytes(32)
      .toString("hex");

    const verificationExpires =
      new Date(Date.now() + 24 * 60 * 60 * 1000);

    const userData = {
      name,
      email: normalizedEmail,
      phoneNumber,
      password: hpwd,
      role,
      isEmailVerified: false,
      emailVerificationToken: verificationToken,
      emailVerificationExpires: verificationExpires,
    };

    let patientLinkCode;

    if (role === "patient") {
      patientLinkCode =
        "MM-" +
        Math.random()
          .toString(36)
          .substring(2, 8)
          .toUpperCase();

      userData.medicalCondition =
        medicalCondition || [];

      userData.patientLinkCode =
        patientLinkCode;
    }

    const newuser = new UserModel(userData);

    await newuser.save();

    const verificationLink =
      `http://localhost:3002/verify-email?token=${verificationToken}`;

    await transporter.sendMail({
      from: "MediMind <MediMindproject@gmail.com>",
      to: normalizedEmail,
      subject: "Verify Your MediMind Email",
      text: `Hello ${name},

Welcome to MediMind!

Please verify your email address by clicking the link below:

${verificationLink}

This verification link will expire in 24 hours.

After verifying your email, you can log in to your MediMind account.

Thank you for choosing MediMind.`,
    });

    const responseData = {
      message:
        "Registration Successful. Please verify your email before logging in.",
    };

    if (role === "patient") {
      responseData.patientLinkCode =
        patientLinkCode;
    }

    res.send(responseData);
  } catch (error) {
    console.log("Registration Error:", error);

    res.send({
      message:
        "Registration Error: " + error.message,
    });
  }
});

app.get("/verify-email", async (req, res) => {
  try {
    const { token } = req.query;

    if (!token) {
      return res.status(400).send(`
        <h2>Invalid verification link.</h2>
        <p>The verification token is missing.</p>
      `);
    }

    const user = await UserModel.findOne({
      emailVerificationToken: token,
      emailVerificationExpires: {
        $gt: new Date(),
      },
    });

    if (!user) {
      return res.status(400).send(`
        <h2>Verification link is invalid or expired.</h2>
        <p>Please register again or request a new verification email.</p>
      `);
    }

    user.isEmailVerified = true;
    user.emailVerificationToken = "";
    user.emailVerificationExpires = undefined;

    await user.save();

    res.send(`
      <div style="
        font-family: Arial, sans-serif;
        text-align: center;
        margin-top: 80px;
      ">
        <h1 style="color: #2563eb;">
          Email Verified!
        </h1>

        <p>
          Your MediMind email has been successfully verified.
        </p>

        <p>
          You can now log in to your account.
        </p>

        <a
          href="http://localhost:5173/"
          style="
            display: inline-block;
            margin-top: 20px;
            padding: 12px 24px;
            background: #2563eb;
            color: white;
            text-decoration: none;
            border-radius: 8px;
          "
        >
          Go to Login
        </a>
      </div>
    `);
  } catch (error) {
    console.log("Email Verification Error:", error);

    res.status(500).send(`
      <h2>Email verification failed.</h2>
      <p>Please try again later.</p>
    `);
  }
});



const chatbotSessions = new Map();

const CHATBOT_SESSION_DURATION =
  8 * 60 * 60 * 1000;


// Create a session after successful login.
const createChatbotSession = (user) => {
  const token = randomBytes(32).toString("hex");

  // Remove expired sessions.
  for (const [key, session] of chatbotSessions) {
    if (session.expiresAt <= Date.now()) {
      chatbotSessions.delete(key);
    }
  }

  chatbotSessions.set(token, {
    userId: user._id.toString(),
    expiresAt:
      Date.now() + CHATBOT_SESSION_DURATION,
  });

  return token;
};


// Identify the authenticated chatbot user.
const getAuthenticatedChatbotUser = async (req) => {
  const authorization =
    req.headers.authorization || "";

  const match = authorization.match(
    /^Bearer ([a-f0-9]{64})$/i
  );

  if (!match) return null;

  const token = match[1];

  const session = chatbotSessions.get(token);

  if (!session) return null;

  if (session.expiresAt <= Date.now()) {
    chatbotSessions.delete(token);
    return null;
  }

  const user = await UserModel.findById(
    session.userId
  ).select("_id name email role isEmailVerified");

  if (
    !user ||
    !user.isEmailVerified ||
    !["patient", "caregiver"].includes(user.role)
  ) {
    return null;
  }

  return user;
};



app.post("/ml/chatbot/logout", (req, res) => {
  const authorization =
    req.headers.authorization || "";

  const match = authorization.match(
    /^Bearer ([a-f0-9]{64})$/i
  );

  if (match) {
    chatbotSessions.delete(match[1]);
  }

  return res.json({
    success: true,
  });
});

// logining
app.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    const normalizedEmail = email
      .trim()
      .toLowerCase();

    const user = await UserModel.findOne({
      email: normalizedEmail,
    });

    if (!user) {
      return res.send({
        message: "Invalid Credentials",
      });
    }

    const match = await bcrypt.compare(
      password,
      user.password
    );

    if (!match) {
      return res.send({
        message: "Invalid Credentials",
      });
    }

    if (
      user.role !== "admin" &&
      !user.isEmailVerified
    ) {
      return res.send({
        message:
          "Please verify your email before logging in.",
      });
    }



    const safeUser = user.toObject();

    delete safeUser.password;
    delete safeUser.emailVerificationToken;
    delete safeUser.emailVerificationExpires;

    const chatbotToken =
  ["patient", "caregiver"].includes(user.role)
    ? createChatbotSession(user)
    : null;

res.send({
  user: safeUser,
  chatbotToken,
  message: "success",
});

  } catch (error) {
    console.log("Login Error:", error);

    res.send({
      message:
        "Login Error.." + error.message,
    });
  }
});
const certificateStorage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, "uploads/");
  },

  filename: function (req, file, cb) {
    const uniqueFilename =
      Date.now() +
      "-" +
      Math.round(Math.random() * 1e9) +
      path.extname(file.originalname);

    cb(null, uniqueFilename);
  },
});

const certificateFileFilter = (req, file, cb) => {
  const allowedTypes = [
    "application/pdf",
    "image/jpeg",
    "image/png",
  ];

  if (allowedTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(
      new Error(
        "Only PDF, JPG, JPEG, and PNG files are allowed"
      ),
      false
    );
  }
};

const certificateUpload = multer({
  storage: certificateStorage,

  limits: {
    fileSize: 5 * 1024 * 1024,
  },

  fileFilter: certificateFileFilter,
});

app.put(
  "/caregiver/certificates",
  certificateUpload.single("certificateFile"),
  async (req, res) => {
    try {
      const { email, certificateName } = req.body;

      if (!email) {
        return res.status(400).send({
          success: false,
          message: "Caregiver email is required",
        });
      }

      if (!certificateName?.trim()) {
        return res.status(400).send({
          success: false,
          message: "Certificate name is required",
        });
      }

      if (!req.file) {
        return res.status(400).send({
          success: false,
          message: "Please select a certificate file",
        });
      }

      const caregiver = await UserModel.findOne({
        email: email.trim().toLowerCase(),
        role: "caregiver",
      });

      if (!caregiver) {
        fs.unlink(req.file.path, () => { });

        return res.status(404).send({
          success: false,
          message: "Caregiver account not found",
        });
      }

      const newCertificate = {
        certificateName: certificateName.trim(),
        certificateFile: `/uploads/${req.file.filename}`,
      };

      caregiver.certificates.push(newCertificate);

      caregiver.professionalVerificationStatus =
        "Pending";

      caregiver.professionalVerifiedAt = null;

      await caregiver.save();

      res.send({
        success: true,
        message:
          "Certificate uploaded successfully and submitted for verification",
        certificates: caregiver.certificates,
        professionalVerificationStatus:
          caregiver.professionalVerificationStatus,
      });
    } catch (error) {
      console.log(
        "Certificate Upload Error:",
        error
      );

      if (req.file?.path) {
        fs.unlink(req.file.path, () => { });
      }

      res.status(500).send({
        success: false,
        message:
          "Unable to upload certificate",
      });
    }
  }
);
app.delete(
  "/caregiver/certificates/:certificateId",
  async (req, res) => {
    try {
      const { certificateId } = req.params;
      const { email } = req.body;

      if (!email) {
        return res.status(400).send({
          success: false,
          message: "Caregiver email is required",
        });
      }

      const caregiver = await UserModel.findOne({
        email,
        role: "caregiver",
      });

      if (!caregiver) {
        return res.status(404).send({
          success: false,
          message: "Caregiver account not found",
        });
      }

      const certificate = caregiver.certificates.id(
        certificateId
      );

      if (!certificate) {
        return res.status(404).send({
          success: false,
          message: "Certificate not found",
        });
      }

      const certificateFile = certificate.certificateFile;

      caregiver.certificates.pull(certificateId);

      await caregiver.save();

      if (certificateFile) {
        const relativeFilePath = certificateFile.replace(
          /^\/+/,
          ""
        );

        const fullFilePath = path.join(
          __dirname,
          relativeFilePath
        );

        fs.unlink(fullFilePath, (error) => {
          if (
            error &&
            error.code !== "ENOENT"
          ) {
            console.log(
              "Certificate File Delete Error:",
              error
            );
          }
        });
      }

      res.send({
        success: true,
        message: "Certificate removed successfully",
        certificates: caregiver.certificates,
      });
    } catch (error) {
      console.log("Certificate Remove Error:", error);

      res.status(500).send({
        success: false,
        message: "Unable to remove certificate",
      });
    }
  }
);



// PATIENT–CAREGIVER MESSAGING
const normalizeMessageEmail = (value) =>
  typeof value === "string"
    ? value.trim().toLowerCase()
    : "";

// Check active patient-caregiver connection
const hasActiveMessageConnection = async (firstEmail, secondEmail) => {
  if (!firstEmail || !secondEmail || firstEmail === secondEmail) {
    return false;
  }

  const link = await CaregiverLinkModel.exists({
    status: "Accepted",
    $or: [
      {
        patientEmail: firstEmail,
        caregiverEmail: secondEmail,
      },
      {
        patientEmail: secondEmail,
        caregiverEmail: firstEmail,
      },
    ],
  });

  return Boolean(link);
};

// Send a message
app.post("/messages/send", async (req, res) => {
  try {
    const senderEmail = normalizeMessageEmail(req.body.senderEmail);
    const receiverEmail = normalizeMessageEmail(req.body.receiverEmail);

    const message =
      typeof req.body.message === "string"
        ? req.body.message.trim()
        : "";

    if (!senderEmail || !receiverEmail || !message || message.length > 1000) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid message.",
      });
    }

    const connected = await hasActiveMessageConnection(
      senderEmail,
      receiverEmail
    );

    if (!connected) {
      return res.status(403).json({
        success: false,
        message: "You can only message an actively connected user.",
      });
    }

    const newMessage = await MessageModel.create({
      senderEmail,
      receiverEmail,
      message,
      isRead: false,
    });

    return res.status(201).json({
      success: true,
      message: newMessage,
    });

  } catch (error) {
    console.error("Send message error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to send message.",
    });
  }
});

// Retrieve conversation
app.get("/messages/conversation", async (req, res) => {
  try {
    const userEmail = normalizeMessageEmail(req.query.userEmail);
    const otherEmail = normalizeMessageEmail(req.query.otherEmail);

    const connected = await hasActiveMessageConnection(
      userEmail,
      otherEmail
    );

    if (!connected) {
      return res.status(403).json({
        success: false,
        message: "No active connection found.",
      });
    }

    const messages = await MessageModel.find({
      $or: [
        {
          senderEmail: userEmail,
          receiverEmail: otherEmail,
        },
        {
          senderEmail: otherEmail,
          receiverEmail: userEmail,
        },
      ],
    }).sort({ createdAt: 1, _id: 1 });

    return res.json({
      success: true,
      messages,
    });

  } catch (error) {
    console.error("Load messages error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to load conversation.",
    });
  }
});

// Get unread messages
app.get("/messages/unread/:userEmail", async (req, res) => {
  try {
    const userEmail = normalizeMessageEmail(req.params.userEmail);

    const links = await CaregiverLinkModel.find({
      status: "Accepted",
      $or: [
        { patientEmail: userEmail },
        { caregiverEmail: userEmail },
      ],
    });

    const connectedEmails = links.map((link) =>
      link.patientEmail === userEmail
        ? link.caregiverEmail
        : link.patientEmail
    );

    const unreadMessages = await MessageModel.find({
      receiverEmail: userEmail,
      senderEmail: { $in: connectedEmails },
      isRead: false,
    }).sort({ createdAt: -1 });

    return res.json({
      success: true,
      unreadCount: unreadMessages.length,
      messages: unreadMessages,
    });

  } catch (error) {
    console.error("Unread messages error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to load unread messages.",
    });
  }
});

// Mark conversation messages as read
app.put("/messages/read", async (req, res) => {
  try {
    const userEmail = normalizeMessageEmail(req.body.userEmail);
    const otherEmail = normalizeMessageEmail(req.body.otherEmail);

    const connected = await hasActiveMessageConnection(
      userEmail,
      otherEmail
    );

    if (!connected) {
      return res.status(403).json({
        success: false,
        message: "No active connection found.",
      });
    }

    await MessageModel.updateMany(
      {
        senderEmail: otherEmail,
        receiverEmail: userEmail,
        isRead: false,
      },
      {
        $set: {
          isRead: true,
          readAt: new Date(),
        },
      }
    );

    return res.json({
      success: true,
    });

  } catch (error) {
    console.error("Mark messages as read error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to update messages.",
    });
  }
});


 // Submit a caregiver replacement request
app.post("/caregiver-replacement/request", async (req, res) => {
  try {

const {
  patientEmail,
  currentCaregiverEmail,
  requestedBy,
  reason,
  requestType = "Replacement",
  patientPreferences = {},
} = req.body;


    const patient = String(patientEmail || "").trim().toLowerCase();
    const caregiver = String(currentCaregiverEmail || "")
      .trim()
      .toLowerCase();
    const requestReason = String(reason || "").trim();


const preferences = {
  preferredGender:
    patientPreferences.preferredGender || "No Preference",

  preferredLanguage:
    String(patientPreferences.preferredLanguage || "").trim(),

  preferredRelationship:
    patientPreferences.preferredRelationship || "No Preference",

  additionalRequirements:
    String(patientPreferences.additionalRequirements || "").trim(),
};

if (
  !["Female", "Male", "No Preference"].includes(
    preferences.preferredGender
  ) ||
  ![
    "Family Member",
    "Professional Caregiver",
    "No Preference",
  ].includes(preferences.preferredRelationship) ||
  preferences.preferredLanguage.length > 100 ||
  preferences.additionalRequirements.length > 1000
) {
  return res.status(400).json({
    success: false,
    message: "Invalid caregiver preferences.",
  });
}


    if (
      !patient ||
      !caregiver ||
      !["patient", "caregiver"].includes(requestedBy) ||
      !requestReason ||
      !["Replacement", "Disconnection"].includes(requestType) ||
      requestReason.length > 1000
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide valid replacement request details.",
      });
    }

    // Confirm that both accounts exist.
    const [patientUser, caregiverUser] = await Promise.all([
      UserModel.findOne({
        email: patient,
        role: "patient",
      }),
      UserModel.findOne({
        email: caregiver,
        role: "caregiver",
      }),
    ]);

    if (!patientUser || !caregiverUser) {
      return res.status(404).json({
        success: false,
        message: "Patient or caregiver account not found.",
      });
    }

    // Check the exact accepted caregiver-patient relationship.
    const existingLink = await CaregiverLinkModel.findOne({
      patientEmail: patient,
      caregiverEmail: caregiver,
      status: "Accepted",
    });

    if (!existingLink) {
      return res.status(403).json({
        success: false,
        message: "An active caregiver-patient connection is required.",
      });
    }

    // Avoid multiple open requests for the same connection.
    const existingRequest =
      await CaregiverReplacementRequestModel.findOne({
        patientEmail: patient,
        currentCaregiverEmail: caregiver,
        status: {
          $in: [
            "Pending",
            "Under Review",
            "Awaiting Replacement",
            "Awaiting Caregiver Response",
            "Awaiting Patient Confirmation",
            "Approved",
          ],
        },
      });

    if (existingRequest) {
      return res.status(409).json({
        success: false,
        message: "A replacement request is already in progress.",
      });
    }


const request = await CaregiverReplacementRequestModel.create({
  patientEmail: patient,
  currentCaregiverEmail: caregiver,
  requestedBy,
  requestType,
  reason: requestReason,

  patientPreferences:
    requestType === "Replacement" &&
    requestedBy === "patient"
      ? preferences
      : undefined,

  status: "Pending",
});


    return res.status(201).json({
      success: true,
      message: "Caregiver replacement request submitted successfully.",
      request,
    });
  } catch (error) {
    console.error("Caregiver replacement request error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to submit caregiver replacement request.",
    });
  }
});


 // Get the patient's caregiver change requests
app.get("/patient/caregiver-change-requests/:email", async (req, res) => {
  try {
    const patientEmail = String(req.params.email || "")
      .trim()
      .toLowerCase();

    const patient = await UserModel.findOne({
      email: patientEmail,
      role: "patient",
    }).select("_id");

    if (!patient) {
      return res.status(404).json({
        success: false,
        message: "Patient not found.",
      });
    }

    const requests =
      await CaregiverReplacementRequestModel.find({
        patientEmail,
      })
        

.select(
  "requestType requestedBy reason status adminRemarks " +
  "patientPreferences currentCaregiverEmail proposedCaregiverEmail " +
  "proposedCaregiverConsent patientConsent patientRemarks " +
  "proposedCaregiverRemarks createdAt reviewedAt"
)


        .sort({ createdAt: -1 })
        .lean();

   
const requestsWithProfiles = await Promise.all(
  requests.map(async (request) => {
    let proposedCaregiverProfile = null;

    if (
      request.status === "Awaiting Patient Confirmation" &&
      request.proposedCaregiverEmail
    ) {
      const caregiver = await UserModel.findOne({
        email: request.proposedCaregiverEmail,
        role: "caregiver",
      })
        .select(
          "name email gender languages degree experience " +
          "location professionalVerificationStatus"
        )
        .lean();

      if (caregiver) {
        proposedCaregiverProfile = caregiver;
      }
    }

    return {
      ...request,
      proposedCaregiverProfile,
    };
  })
);

return res.json({
  success: true,
  requests: requestsWithProfiles,
});

  } catch (error) {
    console.error("Load caregiver change requests error:", error);

    return res.status(500).json({
      success: false,
      requests: [],
      message: "Unable to load caregiver change requests.",
    });
  }
});


 // Caregiver — View caregiver change requests
app.get(
  "/caregiver/caregiver-change-requests/:email",
  async (req, res) => {
    try {
      const caregiverEmail = String(req.params.email || "")
        .trim()
        .toLowerCase();

      if (!caregiverEmail) {
        return res.status(400).json({
          success: false,
          message: "Caregiver email is required.",
        });
      }

      const caregiver = await UserModel.findOne({
        email: caregiverEmail,
        role: "caregiver",
      }).select("_id");

      if (!caregiver) {
        return res.status(404).json({
          success: false,
          message: "Caregiver not found.",
        });
      }

      const requests =
        await CaregiverReplacementRequestModel.find({
          currentCaregiverEmail: caregiverEmail,
        })
          .select(
            "patientEmail currentCaregiverEmail requestedBy " +
            "requestType reason status adminRemarks " +
            "createdAt reviewedAt completedAt"
          )
          .sort({ createdAt: -1 })
          .lean();

      return res.json({
        success: true,
        requests,
      });
    } catch (error) {
      console.error(
        "Load caregiver change requests error:",
        error
      );

      return res.status(500).json({
        success: false,
        requests: [],
        message: "Unable to load caregiver change requests.",
      });
    }
  }
);


 // Admin — View caregiver replacement requests
app.post("/admin/caregiver-replacement-requests", async (req, res) => {
  try {
    const { adminEmail, adminPassword } = req.body;

    if (!adminEmail || !adminPassword) {
      return res.status(400).json({
        success: false,
        message: "Administrator credentials are required.",
      });
    }

    const admin = await UserModel.findOne({
      email: String(adminEmail).trim().toLowerCase(),
      role: "admin",
    });

    if (
      !admin ||
      !(await bcrypt.compare(adminPassword, admin.password))
    ) {
      return res.status(403).json({
        success: false,
        message: "Invalid administrator credentials.",
      });
    }

    const requests =
      await CaregiverReplacementRequestModel.find()
        .sort({ createdAt: -1 })
        .lean();

    return res.json({
      success: true,
      requests,
    });
  } catch (error) {
    console.error(
      "Load caregiver replacement requests error:",
      error
    );

    return res.status(500).json({
      success: false,
      requests: [],
      message: "Unable to load caregiver replacement requests.",
    });
  }
});


 // Admin — Review caregiver replacement request
app.put(
  "/admin/caregiver-replacement-requests/:requestId/review",
  async (req, res) => {
    try {
      const { requestId } = req.params;

      const {
        adminEmail,
        adminPassword,
        status,
        adminRemarks,
      } = req.body;

      const allowedStatuses = [
        "Under Review",
        "Awaiting Replacement",
        "Rejected",
      ];

      if (!mongoose.isValidObjectId(requestId)) {
        return res.status(400).json({
          success: false,
          message: "Invalid replacement request ID.",
        });
      }

      if (!allowedStatuses.includes(status)) {
        return res.status(400).json({
          success: false,
          message: "Invalid review status.",
        });
      }

      const remarks = String(adminRemarks || "").trim();

      if (
        remarks.length > 1000 ||
        (status === "Rejected" && !remarks)
      ) {
        return res.status(400).json({
          success: false,
          message:
            "Please provide valid remarks. Rejection requires a reason.",
        });
      }

      // Verify administrator credentials.
      const admin = await UserModel.findOne({
        email: String(adminEmail || "").trim().toLowerCase(),
        role: "admin",
      });

      if (
        !admin ||
        !adminPassword ||
        !(await bcrypt.compare(adminPassword, admin.password))
      ) {
        return res.status(403).json({
          success: false,
          message: "Invalid administrator credentials.",
        });
      }

      const request =
        await CaregiverReplacementRequestModel.findById(
          requestId
        );

      if (!request) {
        return res.status(404).json({
          success: false,
          message: "Replacement request not found.",
        });
      }

      if (
        !["Pending", "Under Review", "Awaiting Replacement"]
          .includes(request.status)
      ) {
        return res.status(409).json({
          success: false,
          message:
            "This request cannot be reviewed in its current status.",
        });
      }

      // Verify the exact caregiver-patient relationship.
      const connection = await CaregiverLinkModel.findOne({
        patientEmail: request.patientEmail,
        caregiverEmail: request.currentCaregiverEmail,
        status: "Accepted",
      });

      if (!connection) {
        return res.status(409).json({
          success: false,
          message:
            "The original caregiver-patient connection is no longer active.",
        });
      }

      const updatedRequest =
        await CaregiverReplacementRequestModel.findOneAndUpdate(
          {
            _id: requestId,
            status: request.status,
          },
          {
            $set: {
              status,
              adminRemarks: remarks,
              reviewedAt: new Date(),
            },
          },
          {
            new: true,
            runValidators: true,
          }
        );

      if (!updatedRequest) {
        return res.status(409).json({
          success: false,
          message:
            "Request changed. Please refresh and try again.",
        });
      }

      return res.json({
        success: true,
        message: "Replacement request reviewed successfully.",
        request: updatedRequest,
      });
    } catch (error) {
      console.error(
        "Caregiver replacement review error:",
        error
      );

      return res.status(500).json({
        success: false,
        message: "Unable to review replacement request.",
      });
    }
  }
);


 // Admin proposes a replacement caregiver
app.put(
  "/admin/caregiver-replacement-requests/:requestId/propose",
  async (req, res) => {
    try {
      const { requestId } = req.params;
      const {
        adminEmail,
        adminPassword,
        proposedCaregiverEmail,
      } = req.body;

      if (!mongoose.isValidObjectId(requestId)) {
        return res.status(400).json({
          success: false,
          message: "Invalid request ID.",
        });
      }

      const admin = await UserModel.findOne({
        email: String(adminEmail || "").trim().toLowerCase(),
        role: "admin",
      });

      if (
        !admin ||
        !adminPassword ||
        !(await bcrypt.compare(adminPassword, admin.password))
      ) {
        return res.status(403).json({
          success: false,
          message: "Invalid administrator credentials.",
        });
      }

      const request =
        await CaregiverReplacementRequestModel.findById(
          requestId
        );

      if (!request) {
        return res.status(404).json({
          success: false,
          message: "Replacement request not found.",
        });
      }

      if (request.requestType === "Disconnection") {
        return res.status(409).json({
          success: false,
          message:
            "This request is for disconnection without replacement.",
        });
      }

      if (
        !["Pending", "Under Review", "Awaiting Replacement"]
          .includes(request.status)
      ) {
        return res.status(409).json({
          success: false,
          message:
            "This request cannot receive a proposal in its current status.",
        });
      }

      // Verify the original caregiver-patient connection.
      const currentLink = await CaregiverLinkModel.findOne({
        patientEmail: request.patientEmail,
        caregiverEmail: request.currentCaregiverEmail,
        status: "Accepted",
      });

      if (!currentLink) {
        return res.status(409).json({
          success: false,
          message:
            "The current caregiver-patient connection was not found.",
        });
      }

      const proposedEmail = String(
        proposedCaregiverEmail || ""
      ).trim().toLowerCase();

      const proposedCaregiver = await UserModel.findOne({
        email: proposedEmail,
        role: "caregiver",
      });

      if (!proposedCaregiver) {
        return res.status(404).json({
          success: false,
          message: "Proposed caregiver not found.",
        });
      }

      if (
        proposedEmail === request.currentCaregiverEmail
      ) {
        return res.status(400).json({
          success: false,
          message:
            "Please select a different caregiver.",
        });
      }

      const existingLink = await CaregiverLinkModel.findOne({
        patientEmail: request.patientEmail,
        caregiverEmail: proposedEmail,
        status: "Accepted",
      });

      if (existingLink) {
        return res.status(409).json({
          success: false,
          message:
            "This caregiver is already connected to the patient.",
        });
      }

      const updated =
        await CaregiverReplacementRequestModel.findOneAndUpdate(
          {
            _id: requestId,
            status: request.status,
          },
          {
            $set: {
              proposedCaregiverEmail: proposedEmail,
              proposedCaregiverConsent: "Pending",
              patientConsent: "Pending",
              status: "Awaiting Caregiver Response",
              reviewedAt: new Date(),
            },
          },
          {
            new: true,
            runValidators: true,
          }
        );

      if (!updated) {
        return res.status(409).json({
          success: false,
          message: "Request changed. Please refresh.",
        });
      }

      return res.json({
        success: true,
        message:
          "Replacement caregiver proposed successfully.",
        request: updated,
      });
    } catch (error) {
      console.error("Propose caregiver error:", error);

      return res.status(500).json({
        success: false,
        message: "Unable to propose a replacement caregiver.",
      });
    }
  }
);


 // Admin — Complete an approved caregiver replacement
app.put(
  "/admin/caregiver-replacement-requests/:requestId/complete",
  async (req, res) => {
    const { requestId } = req.params;
    const { adminEmail, adminPassword } = req.body;

    if (!mongoose.isValidObjectId(requestId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid replacement request ID.",
      });
    }

    try {
      // Verify administrator credentials.
      const admin = await UserModel.findOne({
        email: String(adminEmail || "").trim().toLowerCase(),
        role: "admin",
      });

      if (
        !admin ||
        !adminPassword ||
        !(await bcrypt.compare(adminPassword, admin.password))
      ) {
        return res.status(403).json({
          success: false,
          message: "Invalid administrator credentials.",
        });
      }

      // All connection changes must succeed together.
      const session = await mongoose.startSession();

      let completedRequest;

      try {
        await session.withTransaction(async () => {
          const request =
            await CaregiverReplacementRequestModel.findOne({
              _id: requestId,
              requestType: "Replacement",
              status: "Approved",
              patientConsent: "Accepted",
              proposedCaregiverConsent: "Accepted",
            }).session(session);

          if (!request || !request.proposedCaregiverEmail) {
            throw new Error(
              "Replacement is not fully approved."
            );
          }

          const patient = await UserModel.findOne({
            email: request.patientEmail,
            role: "patient",
          }).session(session);

          const newCaregiver = await UserModel.findOne({
            email: request.proposedCaregiverEmail,
            role: "caregiver",
          }).session(session);

          if (!patient || !newCaregiver) {
            throw new Error(
              "Patient or proposed caregiver no longer exists."
            );
          }

          // Check the exact original relationship.
          const oldLink = await CaregiverLinkModel.findOne({
            patientEmail: request.patientEmail,
            caregiverEmail: request.currentCaregiverEmail,
            status: "Accepted",
          }).session(session);

          if (!oldLink) {
            throw new Error(
              "The original caregiver connection is no longer active."
            );
          }

          if (
            request.currentCaregiverEmail ===
            request.proposedCaregiverEmail
          ) {
            throw new Error(
              "The replacement must be a different caregiver."
            );
          }

         // Check the new caregiver's available capacity.
const activePatientCount =
  await CaregiverLinkModel.countDocuments({
    caregiverEmail: request.proposedCaregiverEmail,
    status: "Accepted",
  }).session(session);

if (activePatientCount >= MAX_PATIENTS_PER_CAREGIVER) {
  throw new Error(
    "The proposed caregiver has reached the patient limit."
  );
}

// Remove any previous inactive request to the new caregiver.
await CaregiverLinkModel.deleteMany(
  {
    patientEmail: request.patientEmail,
    caregiverEmail: request.proposedCaregiverEmail,
    status: { $ne: "Accepted" },
  },
  { session }
);

// Transfer the existing active connection.
oldLink.caregiverEmail = request.proposedCaregiverEmail;
oldLink.status = "Accepted";
oldLink.relationship = "Caregiver";
oldLink.requestedBy = "patient";
oldLink.patientLinkCode = patient.patientLinkCode;
oldLink.medicationManagementPermission = false;
oldLink.requestedAt = new Date();

await oldLink.save({ session });

          const completed =
            await CaregiverReplacementRequestModel.updateOne(
              {
                _id: requestId,
                status: "Approved",
                patientConsent: "Accepted",
                proposedCaregiverConsent: "Accepted",
              },
              {
                $set: {
                  status: "Completed",
                  completedAt: new Date(),
                },
              },
              { session }
            );

          if (completed.modifiedCount !== 1) {
            throw new Error(
              "Unable to finalize the replacement request."
            );
          }

          completedRequest = requestId;
        });
      } finally {
        await session.endSession();
      }

      return res.json({
        success: true,
        message: "Caregiver replacement completed successfully.",
        requestId: completedRequest,
      });
    } catch (error) {
      console.error(
        "Complete caregiver replacement error:",
        error
      );

      return res.status(409).json({
        success: false,
        message:
          "Unable to complete the caregiver replacement. No completed transition was confirmed.",
      });
    }
  }
);


 // Admin completes a patient-requested disconnection
app.put(
  "/admin/caregiver-replacement-requests/:requestId/complete-disconnection",
  async (req, res) => {
    const { requestId } = req.params;
    const { adminEmail, adminPassword } = req.body;

    if (!mongoose.isValidObjectId(requestId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid request ID.",
      });
    }

    try {
      const admin = await UserModel.findOne({
        email: String(adminEmail || "").trim().toLowerCase(),
        role: "admin",
      });

      if (
        !admin ||
        !adminPassword ||
        !(await bcrypt.compare(adminPassword, admin.password))
      ) {
        return res.status(403).json({
          success: false,
          message: "Invalid administrator credentials.",
        });
      }

      const session = await mongoose.startSession();

      try {
        await session.withTransaction(async () => {
          const request =
            await CaregiverReplacementRequestModel.findOne({
              _id: requestId,
              requestType: "Disconnection",
              requestedBy: "patient",
              status: {
                $in: ["Pending", "Under Review"],
              },
            }).session(session);

          if (!request) {
            throw new Error(
              "No eligible patient disconnection request found."
            );
          }

          const patient = await UserModel.findOne({
            email: request.patientEmail,
            role: "patient",
          }).session(session);

          if (!patient) {
            throw new Error("Patient account not found.");
          }

          // Remove only this exact caregiver-patient relationship.
          const result = await CaregiverLinkModel.deleteOne(
            {
              patientEmail: request.patientEmail,
              caregiverEmail: request.currentCaregiverEmail,
              status: "Accepted",
            },
            { session }
          );

          if (result.deletedCount !== 1) {
            throw new Error(
              "The active caregiver-patient connection was not found."
            );
          }

          const completed =
            await CaregiverReplacementRequestModel.updateOne(
              {
                _id: requestId,
                status: request.status,
                requestType: "Disconnection",
                requestedBy: "patient",
              },
              {
                $set: {
                  status: "Completed",
                  completedAt: new Date(),
                },
              },
              { session }
            );

          if (completed.modifiedCount !== 1) {
            throw new Error(
              "Unable to complete the disconnection request."
            );
          }
        });
      } finally {
        await session.endSession();
      }

      return res.json({
        success: true,
        message: "Caregiver disconnection completed successfully.",
      });
    } catch (error) {
      console.error("Complete disconnection error:", error);

      return res.status(409).json({
        success: false,
        message:
          "Unable to complete disconnection. Please verify the request and relationship.",
      });
    }
  }
);


 // Proposed caregiver — View pending invitations
app.get(
  "/caregiver/replacement-invitations/:email",
  async (req, res) => {
    try {
      const caregiverEmail = String(req.params.email || "")
        .trim()
        .toLowerCase();

      const caregiver = await UserModel.findOne({
        email: caregiverEmail,
        role: "caregiver",
      }).select("_id");

      if (!caregiver) {
        return res.status(404).json({
          success: false,
          message: "Caregiver not found.",
        });
      }

      const invitations =
        await CaregiverReplacementRequestModel.find({
          proposedCaregiverEmail: caregiverEmail,
          status: "Awaiting Caregiver Response",
          proposedCaregiverConsent: "Pending",
          requestType: "Replacement",
        })
          .select(
            "patientEmail requestedBy requestType " +
            "status createdAt"
          )
          .sort({ createdAt: -1 })
          .lean();

      return res.json({
        success: true,
        invitations,
      });
    } catch (error) {
      console.error(
        "Caregiver replacement invitations error:",
        error
      );

      return res.status(500).json({
        success: false,
        invitations: [],
        message: "Unable to load caregiver invitations.",
      });
    }
  }
);


 // Proposed caregiver — Accept or reject replacement invitation
app.put(
  "/caregiver/replacement-invitations/:requestId/respond",
  async (req, res) => {
    try {
      const { requestId } = req.params;

      const {
        caregiverEmail,
        decision,
        remarks,
      } = req.body;

      if (!mongoose.isValidObjectId(requestId)) {
        return res.status(400).json({
          success: false,
          message: "Invalid request ID.",
        });
      }

      const email = String(caregiverEmail || "")
        .trim()
        .toLowerCase();

      const responseRemarks = String(remarks || "").trim();

      if (!["Accepted", "Rejected"].includes(decision)) {
        return res.status(400).json({
          success: false,
          message: "Invalid response.",
        });
      }

      if (
        responseRemarks.length > 1000 ||
        (decision === "Rejected" && !responseRemarks)
      ) {
        return res.status(400).json({
          success: false,
          message:
            "A rejection reason is required (maximum 1000 characters).",
        });
      }

      const caregiver = await UserModel.findOne({
        email,
        role: "caregiver",
      }).select("_id");

      if (!caregiver) {
        return res.status(404).json({
          success: false,
          message: "Caregiver not found.",
        });
      }

      const nextStatus =
        decision === "Accepted"
          ? "Awaiting Patient Confirmation"
          : "Awaiting Replacement";

      const updatedRequest =
        await CaregiverReplacementRequestModel.findOneAndUpdate(
          {
            _id: requestId,
            proposedCaregiverEmail: email,
            requestType: "Replacement",
            status: "Awaiting Caregiver Response",
            proposedCaregiverConsent: "Pending",
          },
          {
            $set: {
              proposedCaregiverConsent: decision,
              proposedCaregiverRemarks: responseRemarks,
              patientConsent: "Pending",
              status: nextStatus,
              ...(decision === "Rejected"
                ? { proposedCaregiverEmail: "" }
                : {}),
            },
          },
          {
            new: true,
            runValidators: true,
          }
        );

      if (!updatedRequest) {
        return res.status(409).json({
          success: false,
          message:
            "Invitation unavailable, already answered, or not assigned to this caregiver.",
        });
      }

      return res.json({
        success: true,
        message:
          decision === "Accepted"
            ? "Invitation accepted. Awaiting patient confirmation."
            : "Invitation rejected. The administrator can propose another caregiver.",
        request: updatedRequest,
      });
    } catch (error) {
      console.error(
        "Caregiver invitation response error:",
        error
      );

      return res.status(500).json({
        success: false,
        message: "Unable to respond to the invitation.",
      });
    }
  }
);


 // Patient — Respond to proposed replacement caregiver
app.put(
  "/patient/caregiver-replacement/:requestId/respond",
  async (req, res) => {
    try {
      const { requestId } = req.params;
      const {
        patientEmail,
        decision,
        remarks,
      } = req.body;

      if (!mongoose.isValidObjectId(requestId)) {
        return res.status(400).json({
          success: false,
          message: "Invalid request ID.",
        });
      }

      const email = String(patientEmail || "")
        .trim()
        .toLowerCase();

      const responseRemarks = String(remarks || "").trim();

      if (!["Accepted", "Rejected"].includes(decision)) {
        return res.status(400).json({
          success: false,
          message: "Invalid decision.",
        });
      }

      if (
        responseRemarks.length > 1000 ||
        (decision === "Rejected" && !responseRemarks)
      ) {
        return res.status(400).json({
          success: false,
          message:
            "Please provide a valid rejection reason (maximum 1000 characters).",
        });
      }

      const patient = await UserModel.findOne({
        email,
        role: "patient",
      }).select("_id");

      if (!patient) {
        return res.status(404).json({
          success: false,
          message: "Patient not found.",
        });
      }

      const request =
        await CaregiverReplacementRequestModel.findOne({
          _id: requestId,
          patientEmail: email,
          requestType: "Replacement",
          status: "Awaiting Patient Confirmation",
          proposedCaregiverConsent: "Accepted",
          patientConsent: "Pending",
        });

      if (!request) {
        return res.status(409).json({
          success: false,
          message:
            "This proposal is unavailable or has already been answered.",
        });
      }

      // Verify the current caregiver relationship still exists.
      const currentLink = await CaregiverLinkModel.findOne({
        patientEmail: email,
        caregiverEmail: request.currentCaregiverEmail,
        status: "Accepted",
      });

      if (!currentLink) {
        return res.status(409).json({
          success: false,
          message:
            "The original caregiver connection is no longer active.",
        });
      }

      const nextStatus =
        decision === "Accepted"
          ? "Approved"
          : "Awaiting Replacement";

      const updatedRequest =
        await CaregiverReplacementRequestModel.findOneAndUpdate(
          {
            _id: requestId,
            patientEmail: email,
            status: "Awaiting Patient Confirmation",
            patientConsent: "Pending",
            proposedCaregiverConsent: "Accepted",
          },
          {
            $set: {
  patientConsent: decision,
  patientRemarks: responseRemarks,
  status: nextStatus,
              ...(decision === "Rejected"
                ? {
                    proposedCaregiverEmail: "",
                    proposedCaregiverConsent: "Pending",
                  }
                : {}),
            },
          },
          {
            new: true,
            runValidators: true,
          }
        );

      if (!updatedRequest) {
        return res.status(409).json({
          success: false,
          message:
            "Request changed. Please refresh and try again.",
        });
      }

      return res.json({
        success: true,
        message:
          decision === "Accepted"
            ? "Proposal accepted. Awaiting administrator completion."
            : "Proposal rejected. The administrator may propose another caregiver.",
        request: updatedRequest,
      });
    } catch (error) {
      console.error(
        "Patient replacement response error:",
        error
      );

      return res.status(500).json({
        success: false,
        message: "Unable to respond to the proposal.",
      });
    }
  }
);





// Direct caregiver disconnection is disabled.
// All changes must use the reviewed caregiver-change workflow.
app.delete("/caregiver-links/disconnect", (req, res) => {
  return res.status(403).json({
    success: false,
    message:
      "Direct disconnection is not allowed. Please submit a caregiver change request for administrator review.",
  });
});


app.put(
  "/user/profile-picture",
  upload.single("profilepic"),
  async (req, res) => {
    try {
      const { email } = req.body;

      if (!email) {
        return res.status(400).send({
          success: false,
          message: "User email is required",
        });
      }

      if (!req.file) {
        return res.status(400).send({
          success: false,
          message: "Please select a profile picture",
        });
      }

      const profilepic = `/uploads/${req.file.filename}`;

      const updatedUser = await UserModel.findOneAndUpdate(
        { email },
        {
          $set: {
            profilepic,
          },
        },
        {
          returnDocument: "after",
        }
      );

      if (!updatedUser) {
        return res.status(404).send({
          success: false,
          message: "User account not found",
        });
      }

      res.send({
        success: true,
        message: "Profile picture updated successfully",
        user: updatedUser,
      });
    } catch (error) {
      console.log("Profile Picture Upload Error:", error);

      res.status(500).send({
        success: false,
        message: "Unable to upload profile picture",
      });
    }
  }
);

app.post("/caregiver/request-link", async (req, res) => {
  try {
    const {
      caregiverEmail,
      patientLinkCode,
      relationship,
    } = req.body;

    if (
      !caregiverEmail ||
      !patientLinkCode ||
      !relationship
    ) {
      return res.send({
        message: "Please complete all fields",
      });
    }

    const caregiver = await UserModel.findOne({
      email: caregiverEmail,
      role: "caregiver",
    });

    if (!caregiver) {
      return res.send({
        message: "Caregiver account not found",
      });
    }

    const formattedCode = patientLinkCode
      .trim()
      .toUpperCase();

    const patient = await UserModel.findOne({
      patientLinkCode: formattedCode,
      role: "patient",
    });

    if (!patient) {
      return res.send({
        message: "Invalid patient link code",
      });
    }

    const existingLink =
      await CaregiverLinkModel.findOne({
        caregiverEmail: caregiver.email,
        patientEmail: patient.email,
      });

    if (existingLink) {
      if (existingLink.status === "Accepted") {
        return res.send({
          message:
            "You are already linked to this patient",
        });
      }

      if (existingLink.status === "Pending") {
        return res.send({
          message:
            "A link request has already been sent",
        });
      }

      if (existingLink.status === "Rejected") {
        existingLink.status = "Pending";
        existingLink.relationship = relationship;
        existingLink.requestedAt = new Date();

        await existingLink.save();

        return res.send({
          message: "Link request sent successfully",
        });
      }
    }

    const newLink = new CaregiverLinkModel({
      caregiverEmail: caregiver.email,
      patientEmail: patient.email,
      relationship,
      status: "Pending",
      patientLinkCode: patient.patientLinkCode,
    });

    await newLink.save();

    res.send({
      message: "Link request sent successfully",
    });
  } catch (error) {
    console.log("Request Link Error:", error);

    res.send({
      message: "Unable to send link request",
    });
  }
});

app.post("/patient/request-caregiver", async (req, res) => {
  try {
    const {
      patientEmail,
      caregiverEmail,
      relationship,
    } = req.body;

    if (!patientEmail || !caregiverEmail) {
      return res.status(400).json({
        success: false,
        message: "Patient and caregiver are required.",
      });
    }

    const patient = await UserModel.findOne({
      email: patientEmail.trim().toLowerCase(),
      role: "patient",
    });

    if (!patient) {
      return res.status(404).json({
        success: false,
        message: "Patient account not found.",
      });
    }

    const caregiver = await UserModel.findOne({
      email: caregiverEmail.trim().toLowerCase(),
      role: "caregiver",
    });

    if (!caregiver) {
      return res.status(404).json({
        success: false,
        message: "Caregiver account not found.",
      });
    }

    const activeCaregiver = await CaregiverLinkModel.findOne({
  patientEmail: patient.email,
  status: "Accepted",
});

if (activeCaregiver) {
  return res.status(409).json({
    success: false,
    message:
      "You already have an active caregiver. You can only have one caregiver at a time. Please submit a caregiver replacement request if you wish to change your caregiver.",
  });
}

    const existingLink = await CaregiverLinkModel.findOne({
      patientEmail: patient.email,
      caregiverEmail: caregiver.email,
    });

    if (existingLink) {
      if (existingLink.status === "Accepted") {
        return res.json({
          success: false,
          message: "This caregiver is already connected to you.",
        });
      }

      if (existingLink.status === "Pending") {
        return res.json({
          success: false,
          message: "A request has already been sent to this caregiver.",
        });
      }

      if (existingLink.status === "Rejected") {
        existingLink.status = "Pending";
        existingLink.relationship =
          relationship || "Caregiver";
        existingLink.requestedBy = "patient";
        existingLink.requestedAt = new Date();

        await existingLink.save();

        return res.json({
          success: true,
          message: "Caregiver request sent successfully.",
        });
      }
    }

    const newLink = new CaregiverLinkModel({
      caregiverEmail: caregiver.email,
      patientEmail: patient.email,
      relationship: relationship || "Caregiver",
      status: "Pending",

      // Required by your CaregiverLink schema
      patientLinkCode: patient.patientLinkCode,

      requestedBy: "patient",
    });

    await newLink.save();

    return res.json({
      success: true,
      message: "Caregiver request sent successfully.",
    });
  } catch (error) {
    console.error(
      "Patient request caregiver error:",
      error
    );

    return res.status(500).json({
      success: false,
      message: "Unable to send caregiver request.",
    });
  }
});

app.get(
  "/patient/caregiver-requests/:patientEmail",
  async (req, res) => {
    try {
      const patientEmail = req.params.patientEmail;

      const requests =
        await CaregiverLinkModel.aggregate([
          {
            $match: {
              patientEmail,
              status: "Pending",
            },
          },
          {
            $lookup: {
              from: "UsersTbl",
              localField: "caregiverEmail",
              foreignField: "email",
              as: "caregiverDetails",
            },
          },
          {
            $unwind: {
              path: "$caregiverDetails",
              preserveNullAndEmptyArrays: true,
            },
          },
          {
            $project: {
              caregiverEmail: 1,
              patientEmail: 1,
              relationship: 1,
              status: 1,
              patientLinkCode: 1,
              requestedAt: 1,

              caregiverName:
                "$caregiverDetails.name",

              caregiverPhoneNumber:
                "$caregiverDetails.phoneNumber",

              caregiverProfilePicture:
                "$caregiverDetails.profilepic",

              caregiverDegree:
                "$caregiverDetails.degree",

              caregiverExperience:
                "$caregiverDetails.experience",

              caregiverLocation:
                "$caregiverDetails.location",

              caregiverBio:
                "$caregiverDetails.bio",

              caregiverLanguages:
                "$caregiverDetails.languages",

              caregiverAvailability:
                "$caregiverDetails.availability",

              caregiverAvailableTimes:
                "$caregiverDetails.availableTimes",

              caregiverCertificates:
                "$caregiverDetails.certificates",


            },
          },
          {
            $sort: {
              requestedAt: -1,
            },
          },
        ]);

      res.json({
        success: true,
        requests,
      });
    } catch (error) {
      console.error(
        "Fetch caregiver requests error:",
        error
      );

      res.status(500).json({
        success: false,
        message:
          "Unable to fetch caregiver requests.",
      });
    }
  }
);


app.get(
  "/patient/connection-request-results/:patientEmail",
  async (req, res) => {
    try {
      const patientEmail = decodeURIComponent(
        req.params.patientEmail
      ).trim().toLowerCase();

      const requests = await CaregiverLinkModel.aggregate([
        {
          $match: {
            patientEmail,
            requestedBy: "patient",
            status: { $in: ["Accepted", "Rejected"] },
          },
        },
        {
          $lookup: {
            from: "UsersTbl",
            localField: "caregiverEmail",
            foreignField: "email",
            as: "caregiverDetails",
          },
        },
        {
          $unwind: {
            path: "$caregiverDetails",
            preserveNullAndEmptyArrays: true,
          },
        },
        {
          $project: {
            caregiverEmail: 1,
            caregiverName: "$caregiverDetails.name",
            status: 1,
            requestedAt: 1,
          },
        },
        {
          $sort: { requestedAt: -1 },
        },
      ]);

      return res.json({
        success: true,
        requests,
      });
    } catch (error) {
      console.error(
        "Connection request results error:",
        error
      );

      return res.status(500).json({
        success: false,
        requests: [],
        message: "Unable to fetch request results.",
      });
    }
  }
);

app.put(
  "/caregiver/profile",
  async (req, res) => {
    try {
      const {
        email,
        gender,
        degree,
        experience,
        location,
        bio,
        languages,
        availability,
        availableTimes,
      } = req.body;

      if (!email) {
        return res.status(400).send({
          success: false,
          message:
            "Caregiver email is required",
        });
      }

      if (
        gender &&
        !["Male", "Female"].includes(
          gender
        )
      ) {
        return res.status(400).send({
          success: false,
          message:
            "Gender must be Male or Female",
        });
      }

      const updatedCaregiver =
        await UserModel.findOneAndUpdate(
          {
            email,
            role: "caregiver",
          },

          {
            $set: {
              gender:
                gender || undefined,

              degree:
                degree?.trim() || "",

              experience:
                experience === "" ||
                  experience === null ||
                  experience === undefined
                  ? undefined
                  : Number(
                    experience
                  ),

              location:
                location?.trim() || "",

              bio:
                bio?.trim() || "",

              languages:
                languages || [],

              availability:
                availability || [],

              availableTimes:
                availableTimes || [],
            },
          },

          {
            returnDocument: "after",
            runValidators: true,
          }
        );

      if (!updatedCaregiver) {
        return res.status(404).send({
          success: false,
          message:
            "Caregiver account not found",
        });
      }

      return res.send({
        success: true,

        message:
          "Caregiver profile updated successfully",

        user: updatedCaregiver,
      });
    } catch (error) {
      console.log(
        "Caregiver Profile Update Error:",
        error
      );

      return res.status(500).send({
        success: false,
        message:
          "Unable to update caregiver profile",
      });
    }
  }
);


app.put("/patient/caregiver-request/:requestId", async (req, res) => {
  try {
    const { requestId } = req.params;
    const { status, patientEmail } = req.body;

    if (!["Accepted", "Rejected"].includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid request status.",
      });
    }

    if (
      !mongoose.isValidObjectId(requestId) ||
      typeof patientEmail !== "string" ||
      !patientEmail.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid request information.",
      });
    }

    const request = await CaregiverLinkModel.findOne({
      _id: requestId,
      patientEmail: patientEmail.trim().toLowerCase(),
      status: "Pending",
    });

    if (!request) {
      return res.status(404).json({
        success: false,
        message: "Caregiver request not found.",
      });
    }

    if (status === "Accepted") {
      const validation = await checkCaregiverPatientLimit(
        request.caregiverEmail,
        request.patientEmail
      );

      if (!validation.allowed) {
        return res.status(409).json({
          success: false,
          message: validation.message,
        });
      }
    }

    request.status = status;
    await request.save();

    return res.json({
      success: true,
      message:
        status === "Accepted"
          ? "Caregiver request accepted."
          : "Caregiver request rejected.",
      request,
    });
  } catch (error) {
    console.error("Update caregiver request error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to update caregiver request.",
    });
  }
});


app.get(
  "/caregiver/patient-preview/:patientLinkCode",
  async (req, res) => {
    try {
      const patientLinkCode = req.params.patientLinkCode
        .trim()
        .toUpperCase();

      const patient = await UserModel.findOne({
        patientLinkCode,
        role: "patient",
      });

      if (!patient) {
        return res.status(404).send({
          success: false,
          message: "Invalid patient link code",
        });
      }

      const medications = await MedicationModel.find({
        userEmail: patient.email,
      });

      const activeMedicationCount = medications.length;

      const prescriptionCount = medications.filter(
        (medication) => medication.prescriptionImage
      ).length;

      res.send({
        success: true,

        patient: {
          name: patient.name,
          profilePicture: patient.profilepic || "",
          medicalConditions:
            patient.medicalCondition || [],
          activeMedicationCount,
          prescriptionCount,
        },
      });
    } catch (error) {
      console.error(
        "Patient preview error:",
        error
      );

      res.status(500).send({
        success: false,
        message: "Unable to load patient preview",
      });
    }
  }
);

app.get("/patient/search-caregivers", async (req, res) => {
  try {
    const {
      search = "",
      language = "",
      gender = "",
      minExperience = "",
      availability = [],
      availableTime = [],
      patientLatitude = "",
      patientLongitude = "",
    } = req.query;

    const filter = {
      role: "caregiver",
      professionalVerificationStatus: "Verified",
    };

    if (search.trim()) {
      filter.$or = [
        {
          name: {
            $regex: search.trim(),
            $options: "i",
          },
        },
        {
          degree: {
            $regex: search.trim(),
            $options: "i",
          },
        },
      ];
    }

    if (language.trim()) {
      filter.languages = {
        $elemMatch: {
          $regex: language.trim(),
          $options: "i",
        },
      };
    }

    if (gender.trim()) {
      filter.gender = gender.trim();
    }

    if (
      minExperience !== "" &&
      !Number.isNaN(Number(minExperience))
    ) {
      filter.experience = {
        $gte: Number(minExperience),
      };
    }

    const selectedDays = Array.isArray(availability)
      ? availability
      : availability
        ? [availability]
        : [];

    if (selectedDays.length > 0) {
      filter.availability = {
        $in: selectedDays,
      };
    }

    const selectedTimes = Array.isArray(availableTime)
      ? availableTime
      : availableTime
        ? [availableTime]
        : [];

    if (selectedTimes.length > 0) {
      filter.availableTimes = {
        $in: selectedTimes,
      };
    }

    const caregivers = await UserModel.find(filter)
      .select(`
        name
        email
        phoneNumber
        profilepic
        gender
        degree
        experience
        location
        latitude
        longitude
        bio
        languages
        availability
        availableTimes
        certificates
        professionalVerificationStatus
        professionalVerifiedAt
      `);

    const hasPatientCoordinates =
      patientLatitude !== "" &&
      patientLongitude !== "" &&
      !Number.isNaN(Number(patientLatitude)) &&
      !Number.isNaN(Number(patientLongitude));

    const toRadians = (degrees) => {
      return degrees * (Math.PI / 180);
    };

    const calculateDistanceKm = (
      lat1,
      lon1,
      lat2,
      lon2
    ) => {
      const earthRadiusKm = 6371;

      const dLat =
        toRadians(lat2 - lat1);

      const dLon =
        toRadians(lon2 - lon1);

      const firstLatitude =
        toRadians(lat1);

      const secondLatitude =
        toRadians(lat2);

      const a =
        Math.sin(dLat / 2) *
        Math.sin(dLat / 2) +
        Math.sin(dLon / 2) *
        Math.sin(dLon / 2) *
        Math.cos(firstLatitude) *
        Math.cos(secondLatitude);

      const c =
        2 *
        Math.atan2(
          Math.sqrt(a),
          Math.sqrt(1 - a)
        );

      return earthRadiusKm * c;
    };

    const caregiversWithDistance =
      caregivers.map((caregiver) => {
        let distanceKm = null;

        const caregiverLatitude =
          caregiver.latitude;

        const caregiverLongitude =
          caregiver.longitude;

        if (
          hasPatientCoordinates &&
          caregiverLatitude !== undefined &&
          caregiverLatitude !== null &&
          caregiverLongitude !== undefined &&
          caregiverLongitude !== null
        ) {
          distanceKm =
            calculateDistanceKm(
              Number(patientLatitude),
              Number(patientLongitude),
              Number(caregiverLatitude),
              Number(caregiverLongitude)
            );
        }

        return {
          ...caregiver.toObject(),

          distanceKm:
            distanceKm === null
              ? null
              : Number(
                distanceKm.toFixed(1)
              ),
        };
      });

    caregiversWithDistance.sort(
      (firstCaregiver, secondCaregiver) => {
        if (
          firstCaregiver.distanceKm === null &&
          secondCaregiver.distanceKm === null
        ) {
          return firstCaregiver.name.localeCompare(
            secondCaregiver.name
          );
        }

        if (
          firstCaregiver.distanceKm === null
        ) {
          return 1;
        }

        if (
          secondCaregiver.distanceKm === null
        ) {
          return -1;
        }

        return (
          firstCaregiver.distanceKm -
          secondCaregiver.distanceKm
        );
      }
    );

    return res.send({
      success: true,
      caregivers:
        caregiversWithDistance,
    });
  } catch (error) {
    console.error(
      "Search caregivers error:",
      error
    );

    return res.status(500).send({
      success: false,
      caregivers: [],
      message:
        "Unable to search caregivers.",
    });
  }
});

app.get(
  "/patient/my-caregivers/:patientEmail",
  async (req, res) => {
    try {
      const patientEmail = decodeURIComponent(
        req.params.patientEmail
      )
        .trim()
        .toLowerCase();

      const caregivers =
        await CaregiverLinkModel.aggregate([
          {
            $match: {
              patientEmail,
              status: "Accepted",
            },
          },

          {
            $lookup: {
              from: "UsersTbl",
              localField: "caregiverEmail",
              foreignField: "email",
              as: "caregiverDetails",
            },
          },

          {
            $unwind: {
              path: "$caregiverDetails",
              preserveNullAndEmptyArrays: true,
            },
          },

          {
            $project: {
              _id: 1,

              caregiverEmail: 1,
              patientEmail: 1,
              relationship: 1,
              status: 1,
              requestedAt: 1,

              caregiverName:
                "$caregiverDetails.name",

              caregiverPhoneNumber:
                "$caregiverDetails.phoneNumber",

              caregiverProfilePicture:
                "$caregiverDetails.profilepic",

              caregiverDegree:
                "$caregiverDetails.degree",

              caregiverExperience:
                "$caregiverDetails.experience",

              caregiverLocation:
                "$caregiverDetails.location",

              caregiverBio:
                "$caregiverDetails.bio",

              caregiverLanguages:
                "$caregiverDetails.languages",

              caregiverAvailability:
                "$caregiverDetails.availability",

              caregiverAvailableTimes:
                "$caregiverDetails.availableTimes",

              caregiverCertificates:
                "$caregiverDetails.certificates",

              caregiverProfessionalVerificationStatus:
                "$caregiverDetails.professionalVerificationStatus",

              caregiverProfessionalVerifiedAt:
                "$caregiverDetails.professionalVerifiedAt",
            },
          },

          {
            $sort: {
              requestedAt: -1,
            },
          },
        ]);

      return res.send({
        success: true,
        caregivers,
      });
    } catch (error) {
      console.error(
        "Fetch patient caregivers error:",
        error
      );

      return res.status(500).send({
        success: false,
        caregivers: [],
        message:
          "Unable to load your caregivers.",
      });
    }
  }
);

app.put("/patient/remove-caregiver", async (req, res) => {
  try {
    const patientEmail = String(req.body.patientEmail || "")
      .trim()
      .toLowerCase();

    const caregiverEmail = String(req.body.caregiverEmail || "")
      .trim()
      .toLowerCase();

    if (!patientEmail || !caregiverEmail) {
      return res.status(400).send({
        success: false,
        message: "Patient and caregiver emails are required.",
      });
    }

    const link = await CaregiverLinkModel.findOneAndUpdate(
      {
        patientEmail,
        caregiverEmail,
        status: "Accepted",
      },
      {
        $set: {
          status: "Removed",
          medicationManagementPermission: false,
        },
      },
      { new: true }
    );

    if (!link) {
      return res.status(404).send({
        success: false,
        message: "Active caregiver connection not found.",
      });
    }

    return res.send({
      success: true,
      message: "Caregiver removed successfully.",
    });
  } catch (error) {
    console.error("Remove caregiver error:", error);

    return res.status(500).send({
      success: false,
      message: "Unable to remove caregiver.",
    });
  }
});


const MAX_PATIENTS_PER_CAREGIVER = 2;

const checkCaregiverPatientLimit = async (
  caregiverEmail,
  patientEmail
) => {
  const normalizedCaregiverEmail = caregiverEmail.trim().toLowerCase();
  const normalizedPatientEmail = patientEmail.trim().toLowerCase();

  const existingPatientCaregiver = await CaregiverLinkModel.findOne({
    patientEmail: normalizedPatientEmail,
    status: "Accepted",
  });

  if (existingPatientCaregiver) {
    return {
      allowed: false,
      message: "This patient already has an active caregiver.",
    };
  }

  const activePatientCount = await CaregiverLinkModel.countDocuments({
    caregiverEmail: normalizedCaregiverEmail,
    status: "Accepted",
  });

  if (activePatientCount >= MAX_PATIENTS_PER_CAREGIVER) {
    return {
      allowed: false,
      message: "This caregiver has reached the maximum of 2 patients.",
    };
  }

  return { allowed: true };
};

app.get(
  "/caregiver/patient-requests/:caregiverEmail",
  async (req, res) => {
    try {
      const caregiverEmail = decodeURIComponent(
        req.params.caregiverEmail
      )
        .trim()
        .toLowerCase();

      const requests =
        await CaregiverLinkModel.aggregate([
          {
            $match: {
              caregiverEmail,
              status: "Pending",
              requestedBy: "patient",
            },
          },

          {
            $lookup: {
              from: "UsersTbl",
              localField: "patientEmail",
              foreignField: "email",
              as: "patientDetails",
            },
          },

          {
            $unwind: {
              path: "$patientDetails",
              preserveNullAndEmptyArrays: true,
            },
          },

          {
            $project: {
              _id: 1,
              caregiverEmail: 1,
              patientEmail: 1,
              relationship: 1,
              status: 1,
              requestedBy: 1,
              requestedAt: 1,
              medicationManagementPermission: 1,

              patientName:
                "$patientDetails.name",

              patientPhoneNumber:
                "$patientDetails.phoneNumber",

              patientProfilePicture:
                "$patientDetails.profilepic",

              patientMedicalConditions:
                "$patientDetails.medicalCondition",
            },
          },

          {
            $sort: {
              requestedAt: -1,
            },
          },
        ]);

      return res.send({
        success: true,
        requests,
      });
    } catch (error) {
      console.error(
        "Fetch patient requests error:",
        error
      );

      return res.status(500).send({
        success: false,
        requests: [],
        message:
          "Unable to load patient requests.",
      });
    }
  }
);


app.put(
  "/caregiver/patient-request/:requestId",
  async (req, res) => {
    try {
      const { requestId } = req.params;
      const { caregiverEmail, status } = req.body;

      if (!["Accepted", "Rejected"].includes(status)) {
        return res.status(400).json({
          success: false,
          message: "Invalid request status.",
        });
      }

      if (
        !mongoose.isValidObjectId(requestId) ||
        typeof caregiverEmail !== "string" ||
        !caregiverEmail.trim()
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid request information.",
        });
      }

      const request = await CaregiverLinkModel.findOne({
        _id: requestId,
        caregiverEmail: caregiverEmail.trim().toLowerCase(),
        status: "Pending",
        requestedBy: "patient",
      });

      if (!request) {
        return res.status(404).json({
          success: false,
          message: "Patient request not found.",
        });
      }

      if (status === "Accepted") {
        const validation = await checkCaregiverPatientLimit(
          request.caregiverEmail,
          request.patientEmail
        );

        if (!validation.allowed) {
          return res.status(409).json({
            success: false,
            message: validation.message,
          });
        }
      }

      request.status = status;
      await request.save();

      return res.json({
        success: true,
        message:
          status === "Accepted"
            ? "Patient request accepted."
            : "Patient request rejected.",
        request,
      });
    } catch (error) {
      console.error("Update patient request error:", error);

      return res.status(500).json({
        success: false,
        message: "Unable to update patient request.",
      });
    }
  }
);



app.get(
  "/patient/my-caregiver/:patientEmail",
  async (req, res) => {
    try {
      const patientEmail =
        decodeURIComponent(
          req.params.patientEmail
        )
          .trim()
          .toLowerCase();

      const link =
        await CaregiverLinkModel.findOne({
          patientEmail,
          status: "Accepted",
        });

      if (!link) {
        return res.send({
          success: true,
          caregiver: null,
          message:
            "You do not have a caregiver yet.",
        });
      }

      const caregiver =
        await UserModel.findOne({
          email: link.caregiverEmail,
          role: "caregiver",
        }).select(`
          name
          email
          phoneNumber
          profilepic
          degree
          experience
          location
          bio
          languages
          availability
          availableTimes
          certificates
          professionalVerificationStatus
          professionalVerifiedAt
        `);

      if (!caregiver) {
        return res.status(404).send({
          success: false,
          message:
            "Caregiver account not found.",
        });
      }

      return res.send({
        success: true,

        caregiver: {
          _id: caregiver._id,
          name: caregiver.name,
          email: caregiver.email,
          phoneNumber:
            caregiver.phoneNumber,
          profilepic:
            caregiver.profilepic,
          degree:
            caregiver.degree,
          experience:
            caregiver.experience,
          location:
            caregiver.location,
          bio:
            caregiver.bio,
          languages:
            caregiver.languages || [],
          availability:
            caregiver.availability || [],
          availableTimes:
            caregiver.availableTimes || [],
          certificates:
            caregiver.certificates || [],

          professionalVerificationStatus:
            caregiver.professionalVerificationStatus ||
            "Not Submitted",

          professionalVerifiedAt:
            caregiver.professionalVerifiedAt ||
            null,

          relationship:
            link.relationship,

          medicationManagementPermission:
            link.medicationManagementPermission || false,

          linkedSince:
            link.requestedAt,

        },
      });
    } catch (error) {
      console.error(
        "My caregiver error:",
        error
      );

      return res.status(500).send({
        success: false,
        message:
          "Unable to load caregiver information.",
      });
    }
  }
);


app.get("/caregiver/patient-requests/:caregiverEmail", async (req, res) => {
  try {
    const caregiverEmail = decodeURIComponent(
      req.params.caregiverEmail
    );

    const requests = await CaregiverLinkModel.aggregate([
      {
        $match: {
          caregiverEmail,
          status: "Pending",
          requestedBy: "patient",
        },
      },
      {
        $lookup: {
          from: "UsersTbl",
          localField: "patientEmail",
          foreignField: "email",
          as: "patientDetails",
        },
      },
      {
        $unwind: {
          path: "$patientDetails",
          preserveNullAndEmptyArrays: true,
        },
      },
      {
        $project: {
          caregiverEmail: 1,
          patientEmail: 1,
          relationship: 1,
          status: 1,
          requestedAt: 1,
          requestedBy: 1,
          patientName: "$patientDetails.name",
          patientProfilePicture: "$patientDetails.profilepic",
        },
      },
      {
        $sort: {
          requestedAt: -1,
        },
      },
    ]);

    return res.json({
      success: true,
      requests,
    });
  } catch (error) {
    console.error("Caregiver patient requests error:", error);

    return res.status(500).json({
      success: false,
      requests: [],
      message: "Unable to load patient requests.",
    });
  }
});


//forgot password 
let otpStore = {};

app.post("/forgot-password", async (req, res) => {
  try {
    const { email } = req.body;

    const user = await UserModel.findOne({ email });

    if (!user) {
      return res.send({ message: "Email not found" });
    }

    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    otpStore[email] = otp;

    await transporter.sendMail({
      from: "MediMind <MediMindproject@gmail.com>",
      to: email,
      subject: "MediMind Password Reset OTP",
      text: `Your MediMind password reset OTP is: ${otp}`,
    });

    res.send({ message: "OTP sent to your email" });
  } catch (error) {
    res.send({ message: "Forgot password error: " + error });
  }
});

app.post("/reset-password", async (req, res) => {
  try {
    const { email, otp, newPassword } = req.body;

    if (otpStore[email] !== otp) {
      return res.send({ message: "Invalid OTP" });
    }

    const hashedPassword = await bcrypt.hash(newPassword, 10);

    await UserModel.updateOne(
      { email },
      { $set: { password: hashedPassword } }
    );

    delete otpStore[email];

    res.send({ message: "Password reset successfully" });
  } catch (error) {
    res.send({ message: "Reset password error: " + error });
  }
});


const validateMedicationSchedule = (frequency, reminderTimes) => {
  const requiredCounts = {
    "Once daily": 1,
    "Twice daily": 2,
    "Three times daily": 3,
    "Every 6 hours": 4,
    "Every 8 hours": 3,
    "Every 12 hours": 2,
    "Weekly": 1,
    "As needed": 0,
  };

  const customMatch = /^Every ([1-9]\d*) (hour|hours|day|days|week|weeks)$/.exec(frequency);

  if (frequency === "Other") {
    return {
      valid: false,
      message: "Please specify a custom frequency interval.",
    };
  }

  if (customMatch) {
    const interval = Number(customMatch[1]);
    const unit = customMatch[2];

    if (
      !Number.isSafeInteger(interval) ||
      (interval === 1 && unit.endsWith("s")) ||
      (interval !== 1 && !unit.endsWith("s"))
    ) {
      return {
        valid: false,
        message: "Please enter a valid custom frequency.",
      };
    }

    if (unit === "hour" || unit === "hours") {
      if (interval > 24 || 24 % interval !== 0) {
        return {
          valid: false,
          message: "Hourly interval must divide evenly into 24 hours.",
        };
      }

      const requiredCount = 24 / interval;

      if (
        !Array.isArray(reminderTimes) ||
        reminderTimes.length !== requiredCount
      ) {
        return {
          valid: false,
          message: `This frequency requires ${requiredCount} reminder times.`,
        };
      }

      const minutes = reminderTimes.map((time) => {
        if (
          typeof time !== "string" ||
          !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)
        ) {
          return NaN;
        }

        const [hours, mins] = time.split(":").map(Number);
        return hours * 60 + mins;
      });

      if (minutes.some((minute) => !Number.isFinite(minute))) {
        return {
          valid: false,
          message: "Please enter valid reminder times.",
        };
      }

      const sorted = [...minutes].sort((a, b) => a - b);
      const expected = interval * 60;

      for (let i = 0; i < sorted.length; i++) {
        const current = sorted[i];
        const next = sorted[(i + 1) % sorted.length];

        if ((next - current + 1440) % 1440 !== expected) {
          return {
            valid: false,
            message: `Reminder times must be exactly ${interval} hours apart.`,
          };
        }
      }

      return { valid: true };
    }

    if (
      unit === "day" ||
      unit === "days" ||
      unit === "week" ||
      unit === "weeks"
    ) {
      if (
        !Array.isArray(reminderTimes) ||
        reminderTimes.length !== 1 ||
        typeof reminderTimes[0] !== "string" ||
        !/^([01]\d|2[0-3]):[0-5]\d$/.test(reminderTimes[0])
      ) {
        return {
          valid: false,
          message:
            "Custom daily and weekly frequencies require exactly one valid reminder time.",
        };
      }

      return { valid: true };
    }

    return {
      valid: false,
      message: "Invalid custom frequency.",
    };
  }

  if (!(frequency in requiredCounts)) {
    return {
      valid: false,
      message: "Please select a valid frequency.",
    };
  }

  const requiredCount = requiredCounts[frequency];

  if (!Array.isArray(reminderTimes) ||
    reminderTimes.length !== requiredCount) {
    return {
      valid: false,
      message: `This frequency requires ${requiredCount} reminder time(s).`,
    };
  }

  if (reminderTimes.some(time =>
    typeof time !== "string" ||
    !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)
  )) {
    return {
      valid: false,
      message: "Please enter valid reminder times.",
    };
  }

  const minutes = reminderTimes.map(time => {
    const [hours, mins] = time.split(":").map(Number);
    return hours * 60 + mins;
  });

  if (new Set(minutes).size !== minutes.length) {
    return {
      valid: false,
      message: "Reminder times must be different.",
    };
  }

  const intervals = {
    "Every 6 hours": 360,
    "Every 8 hours": 480,
    "Every 12 hours": 720,
  };

  if (intervals[frequency]) {
    const sorted = [...minutes].sort((a, b) => a - b);
    const expected = intervals[frequency];

    for (let i = 0; i < sorted.length; i++) {
      const current = sorted[i];
      const next = sorted[(i + 1) % sorted.length];
      const difference = (next - current + 1440) % 1440;

      if (difference !== expected) {
        return {
          valid: false,
          message: `Reminder times must be exactly ${expected / 60} hours apart.`,
        };
      }
    }
  }

  return { valid: true };
};

const normalizeMedicationNameForLookup = (value) =>
  String(value || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ");





const chatbotAnswers = {

  ...systemKnowledgeAnswers,

  GREETING: {
    roles: ["patient", "caregiver"],
    en: "Hello! 💙 I'm Medi, your MediMind assistant. How can I help you today?",
    ar: "مرحبًا! 💙 أنا ميدي، مساعدك في ميدي مايند. كيف يمكنني مساعدتك اليوم؟",
  },

  ISLAMIC_GREETING: {
    roles: ["patient", "caregiver"],
    en: "Wa Alaikum Assalam Wa Rahmatullahi Wa Barakatuh! 💙 How can I help you today?",
    ar: "وعليكم السلام ورحمة الله وبركاته! 💙 كيف يمكنني مساعدتك اليوم؟",
  },

  GOOD_MORNING: {
    roles: ["patient", "caregiver"],
    en: "Good morning! ☀️ Wishing you a lovely day. How can I help you?",
    ar: "صباح النور! ☀️ أتمنى لك يومًا جميلًا. كيف يمكنني مساعدتك؟",
  },

  GOOD_AFTERNOON: {
    roles: ["patient", "caregiver"],
    en: "Good afternoon! 💙 How can I assist you today?",
    ar: "طاب نهارك! 💙 كيف يمكنني مساعدتك اليوم؟",
  },

  GOOD_EVENING: {
    roles: ["patient", "caregiver"],
    en: "Good evening! 💙 How can I help you?",
    ar: "مساء النور! 💙 كيف يمكنني مساعدتك؟",
  },

  GOOD_NIGHT: {
    roles: ["patient", "caregiver"],
    en: "Good night! 🌙 Wishing you a peaceful rest.",
    ar: "تصبح على خير! 🌙 أتمنى لك ليلة هادئة ونومًا مريحًا.",
  },

  GOODBYE: {
    roles: ["patient", "caregiver"],
    en: "Goodbye! 💙 Take care, and remember that I'm here whenever you need help with MediMind.",
    ar: "في أمان الله! 💙 أنا هنا متى ما احتجت إلى المساعدة في استخدام ميدي مايند.",
  },

  THANK_YOU: {
    roles: ["patient", "caregiver"],
    en: "You're very welcome! 💙 I'm happy to help.",
    ar: "العفو! 💙 يسعدني دائمًا مساعدتك.",
  },

  HOW_ARE_YOU: {
    roles: ["patient", "caregiver"],
    en: "I'm here and ready to help! 💙 Is there anything you need assistance with in MediMind?",
    ar: "أنا هنا وجاهز لمساعدتك! 💙 هل تحتاج إلى المساعدة في استخدام ميدي مايند؟",
  },

  BOT_IDENTITY: {
    roles: ["patient", "caregiver"],
    en: "I'm Medi, MediMind's smart assistant. I help you understand and use MediMind's features. I'm not a doctor and cannot provide medical advice.",
    ar: "أنا ميدي، المساعد الذكي لميدي مايند. أساعدك على فهم واستخدام خصائص النظام. لست طبيبًا ولا أقدم استشارات طبية.",
  },

  BOT_CAPABILITIES: {
    roles: ["patient", "caregiver"],
    en: "I can help you understand medication schedules, reminders, medication history, caregiver services, and MediMind settings. I cannot diagnose conditions or recommend medications.",
    ar: "يمكنني مساعدتك في فهم جداول الأدوية والتذكيرات وسجل الأدوية وخدمات مقدمي الرعاية وإعدادات ميدي مايند. لا يمكنني تشخيص الأمراض أو اقتراح الأدوية.",
  },

  COMPLIMENT: {
    roles: ["patient", "caregiver"],
    en: "That's very kind of you! 💙 I'm glad I could help.",
    ar: "شكرًا لك على كلماتك الجميلة! 💙 يسعدني أنني استطعت مساعدتك.",
  },

  APOLOGY: {
    roles: ["patient", "caregiver"],
    en: "No worries at all! 💙 How can I help you?",
    ar: "لا بأس أبدًا! 💙 كيف يمكنني مساعدتك؟",
  },

  ADD_MEDICATION: {
    roles: ["patient"],
    en: "To add a medication:\n1. Open Medications.\n2. Select Add Medication.\n3. Enter your medication details as prescribed.\n4. Review the information and reminder times.\n5. Save your medication.\n\nYou can also upload a prescription image to help fill in the details.",
    ar: "لإضافة دواء:\n١. افتح صفحة الأدوية.\n٢. اضغط على إضافة دواء.\n٣. أدخل بيانات الدواء حسب الوصفة الطبية.\n٤. راجع المعلومات ومواعيد التذكير.\n٥. احفظ الدواء.\n\nيمكنك أيضًا رفع صورة الوصفة الطبية للمساعدة في تعبئة البيانات.",
  },

  VIEW_SCHEDULE: {
    roles: ["patient"],
    en: "Open your patient dashboard to view your scheduled medications, reminder times, and recorded dose statuses.",
    ar: "افتح لوحة التحكم الخاصة بك لعرض الأدوية المجدولة ومواعيد التذكيرات وحالات الجرعات المسجلة.",
  },

  VIEW_HISTORY: {
    roles: ["patient"],
    en: "Open Medication History to review your previously recorded doses. You can filter your records by date, medication, and status, including Taken, Missed, and Skipped.",
    ar: "افتح سجل الأدوية لمراجعة جرعاتك السابقة. يمكنك تصفية السجل حسب التاريخ والدواء والحالة، بما في ذلك الجرعات المأخوذة والفائتة والمتخطاة.",
  },

  OCR_HELP: {
    roles: ["patient"],
    en: "Open Add Medication and upload a clear image of your prescription. MediMind will attempt to extract the medication details automatically.\n\nAlways compare the extracted information with your original prescription and correct any errors before saving.",
    ar: "افتح صفحة إضافة دواء وارفع صورة واضحة للوصفة الطبية. سيحاول ميدي مايند استخراج بيانات الدواء تلقائيًا.\n\nتأكد دائمًا من مطابقة البيانات المستخرجة للوصفة الأصلية وصحح أي أخطاء قبل الحفظ.",
  },

  DAILY_ROUTINE: {
    roles: ["patient"],
    en: "Open Daily Routine to set your wake-up, breakfast, lunch, dinner, and sleeping times. MediMind uses your routine to help suggest reminder times. Always follow your healthcare professional's medication instructions.",
    ar: "افتح صفحة الروتين اليومي لتحديد أوقات الاستيقاظ والفطور والغداء والعشاء والنوم. يستخدم ميدي مايند روتينك للمساعدة في اقتراح مواعيد التذكيرات. التزم دائمًا بتعليمات المختص الصحي بشأن أدويتك.",
  },

  VIEW_PATIENTS: {
    roles: ["caregiver"],
    en: "Open your Caregiver Dashboard and select My Patients. Choose your linked patient to view the information you are authorized to access.",
    ar: "افتح لوحة تحكم مقدم الرعاية واختر مرضاي. حدد المريض المرتبط بك لعرض المعلومات المسموح لك بالاطلاع عليها.",
  },

  CAREGIVER_HELP: {
    roles: ["patient", "caregiver"],
    en: "MediMind allows patients and caregivers to connect through a linking request. Open the caregiver or patient linking page to manage your connection requests.",
    ar: "يتيح ميدي مايند الربط بين المريض ومقدم الرعاية من خلال طلب ارتباط. افتح صفحة الارتباط لإدارة طلباتك.",
  },

  CONTACT_CAREGIVER: {
    roles: ["patient"],
    en: "To contact your caregiver:\n1. Open your patient dashboard.\n2. Find your caregiver card.\n3. Select the messaging option.\n4. Type and send your message.\n\nYou need an active caregiver connection to use this feature. Messaging is not an emergency service.",
    ar: "للتواصل مع مقدم الرعاية:\n١. افتح لوحة التحكم الخاصة بك.\n٢. انتقل إلى بطاقة مقدم الرعاية.\n٣. اختر خيار المراسلة.\n٤. اكتب رسالتك وأرسلها.\n\nيجب أن يكون لديك ارتباط نشط بمقدم رعاية لاستخدام هذه الميزة. المراسلة ليست خدمة طوارئ.",
  },

  CAREGIVER_REPLACEMENT: {
    roles: ["patient"],
    en: "You can submit a caregiver replacement request through the caregiver management section. Provide your reason for requesting a replacement. The administrator will review your request and coordinate the replacement process.",
    ar: "يمكنك تقديم طلب استبدال مقدم الرعاية من خلال قسم إدارة مقدم الرعاية. اذكر سبب طلب الاستبدال، وسيقوم مسؤول النظام بمراجعة الطلب وتنسيق إجراءات الاستبدال.",
  },

  CHANGE_LANGUAGE: {
    roles: ["patient", "caregiver"],
    en: "Open Settings, select Language, and choose either English or Arabic.",
    ar: "افتح الإعدادات، ثم اختر اللغة، وحدد العربية أو الإنجليزية.",
  },

  NOTIFICATIONS_HELP: {
    roles: ["patient", "caregiver"],
    en: "MediMind notifications help you stay informed about medication reminders and relevant updates. Smart notifications may identify patterns in recorded medication habits. They do not automatically change prescribed medication schedules.",
    ar: "تساعدك إشعارات ميدي مايند على متابعة تذكيرات الأدوية والتحديثات المهمة. قد تتعرف الإشعارات الذكية على الأنماط في عادات تسجيل الجرعات، لكنها لا تغير مواعيد الأدوية الموصوفة تلقائيًا.",
  },

  MEDICAL_ADVICE: {
    roles: ["patient", "caregiver"],
    en: "I'm sorry, but I cannot provide medical advice, recommend medications, or decide whether you should change or repeat a dose. Please consult your doctor or pharmacist.\n\nI can help you access your recorded medication information in MediMind.",
    ar: "عذرًا، لا يمكنني تقديم استشارات طبية أو اقتراح أدوية أو تحديد ما إذا كان ينبغي تغيير الجرعة أو تكرارها. يرجى التواصل مع طبيبك أو الصيدلي.\n\nيمكنني مساعدتك في الوصول إلى معلومات أدويتك المسجلة في ميدي مايند.",
  },

  URGENT_HELP: {
    roles: ["patient", "caregiver"],
    en: "This may be a medical emergency. Please contact emergency medical services immediately. Do not wait for MediMind or your caregiver to respond. MediMind is not an emergency medical service.",
    ar: "قد تكون هذه حالة طبية طارئة. يرجى التواصل مع خدمات الطوارئ الطبية فورًا. لا تنتظر رد ميدي مايند أو مقدم الرعاية. ميدي مايند ليس خدمة طبية للطوارئ.",
  },

  CAREGIVER_PATIENT_LIMIT: {
  roles: ["caregiver", "patient"],

  en: `A caregiver can be linked to a maximum of ${
    MAX_PATIENTS_PER_CAREGIVER
  } patients at the same time. If the caregiver has reached this limit, another patient cannot be accepted until an existing connection ends.`,

  ar: `يمكن لمقدم الرعاية الارتباط بحد أقصى ${
    MAX_PATIENTS_PER_CAREGIVER
  } من المرضى في الوقت نفسه. عند الوصول إلى الحد الأقصى، لا يمكن قبول مريض إضافي حتى ينتهي أحد الارتباطات الحالية.`,
},

FEELING_UNWELL: {
  roles: ["patient", "caregiver"],

  en: "I'm sorry you're feeling unwell today. 💙 Your health and well-being matter. Please consider contacting a healthcare professional if your symptoms persist or worsen. If your symptoms are severe, seek urgent medical help.",

  ar: "يؤسفني أنك لا تشعر بخير اليوم. 💙 صحتك وراحتك مهمتان. يرجى التواصل مع مختص صحي إذا استمرت الأعراض أو ازدادت سوءًا، وطلب المساعدة الطبية العاجلة إذا كانت الأعراض شديدة.",
},

PATIENT_UNWELL: {
  roles: ["patient", "caregiver"],

  en: "I'm sorry to hear that. 💙 I hope they feel better soon. Please contact a healthcare professional about their symptoms. You can also review their recorded medication information in MediMind if you have permission to access it.",

  ar: "يؤسفني سماع ذلك. 💙 أتمنى له الشفاء العاجل. يرجى التواصل مع مختص صحي بشأن الأعراض. يمكنك أيضًا مراجعة معلومات الأدوية المسجلة في ميدي مايند إذا كان لديك الإذن بالاطلاع عليها.",
},

EMOTIONAL_SUPPORT: {
  roles: ["patient", "caregiver"],

  en: "I'm sorry you're having a difficult time. 💙 Your well-being matters too. Consider reaching out to someone you trust or a qualified professional for support. I'm also here to help you with MediMind.",

  ar: "يؤسفني أنك تمر بوقت صعب. 💙 راحتك وصحتك النفسية مهمتان أيضًا. حاول التواصل مع شخص تثق به أو مختص للحصول على الدعم. وأنا هنا لمساعدتك في استخدام ميدي مايند.",
},

};

const getChatbotTodayDoses = async (userEmail) => {
  if (!userEmail) {
    throw new Error("Patient identity is required.");
  }

  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Muscat",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());

  const doses = await DoseRecordModel.find({
    userEmail,
    scheduledDate: today,
  })
    .sort({ scheduledTime: 1 })
    .lean();

  return doses;
};


const getChatbotMedicationReply = (
  intent,
  doses,
  language
) => {
  const isArabic = language === "ar";

  const statusLabels = {
    Upcoming: isArabic ? "مجدولة" : "Upcoming",
    Taken: isArabic ? "مأخوذة" : "Taken",
    Missed: isArabic ? "فائتة" : "Missed",
    Skipped: isArabic ? "متخطاة" : "Skipped",
  };

  const formatDose = (dose) =>
    isArabic
      ? `• ${dose.medicationName}\n  الجرعة المسجلة: ${dose.dosage}\n  الموعد: ${dose.scheduledTime}\n  الحالة: ${statusLabels[dose.status]}`
      : `• ${dose.medicationName}\n  Recorded dosage: ${dose.dosage}\n  Time: ${dose.scheduledTime}\n  Status: ${statusLabels[dose.status]}`;

  const upcoming = doses.filter(
    (dose) => dose.status === "Upcoming"
  );

  const missed = doses.filter(
    (dose) => dose.status === "Missed"
  );

  const taken = doses.filter(
    (dose) => dose.status === "Taken"
  );

  const skipped = doses.filter(
    (dose) => dose.status === "Skipped"
  );

  switch (intent) {


case "NEXT_DOSE": {

  const currentTime = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Muscat",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date());

  // Only consider upcoming doses whose scheduled
  // time has not passed.
  const futureDoses = upcoming
    .filter(
      (dose) => dose.scheduledTime >= currentTime
    )
    .sort(
      (a, b) =>
        a.scheduledTime.localeCompare(b.scheduledTime)
    );

  if (!futureDoses.length) {
    return isArabic
      ? "لا توجد جرعات قادمة في سجلك اليوم. يمكنك مراجعة جدول أدويتك للاطلاع على المواعيد الأخرى."
      : "There are no upcoming doses in today's records. You can check your medication schedule for other dates.";
  }

  const nextTime = futureDoses[0].scheduledTime;

  // Include all medications scheduled
  // at the same upcoming time.
  const nextDoses = futureDoses.filter(
    (dose) => dose.scheduledTime === nextTime
  );

  return (
    (isArabic
      ? `موعد جرعتك القادمة المسجلة اليوم هو الساعة ${nextTime}.`
      : `Your next recorded dose time today is ${nextTime}.`) +
    "\n\n" +
    nextDoses.map(formatDose).join("\n\n")
  );
}

    case "TODAY_MEDICATIONS": {
      if (!doses.length) {
        return isArabic
          ? "لا توجد جرعات مسجلة في جدولك اليوم."
          : "There are no dose records in your schedule today.";
      }

      const summary = isArabic
        ? `عدد الجرعات المجدولة اليوم: ${doses.length}\n\nمأخوذة: ${taken.length}\nفائتة: ${missed.length}\nمتخطاة: ${skipped.length}\nمجدولة: ${upcoming.length}`
        : `Total scheduled doses today: ${doses.length}\n\nTaken: ${taken.length}\nMissed: ${missed.length}\nSkipped: ${skipped.length}\nUpcoming: ${upcoming.length}`;

      return (
        summary +
        "\n\n" +
        doses.map(formatDose).join("\n\n")
      );
    }

    case "REMAINING_DOSES": {
      if (!upcoming.length) {
        return isArabic
          ? "لا توجد جرعات بحالة مجدولة في سجلك اليوم."
          : "You have no doses marked as upcoming in today's records.";
      }

      return (
        (isArabic
          ? `عدد الجرعات التي لا تزال بحالة مجدولة اليوم: ${upcoming.length}`
          : `Doses still marked as upcoming today: ${upcoming.length}`) +
        "\n\n" +
        upcoming.map(formatDose).join("\n\n")
      );
    }

    case "MISSED_DOSES": {
      if (!missed.length) {
        return isArabic
          ? "لا توجد جرعات مسجلة كجرعات فائتة اليوم. 💙"
          : "You have no doses recorded as missed today. 💙";
      }

      return (
        (isArabic
          ? `عدد الجرعات المسجلة كجرعات فائتة اليوم: ${missed.length}`
          : `Doses recorded as missed today: ${missed.length}`) +
        "\n\n" +
        missed.map(formatDose).join("\n\n") +
        "\n\n" +
        (isArabic
          ? "إذا لم تكن متأكدًا مما يجب فعله بشأن جرعة فائتة، يرجى استشارة طبيبك أو الصيدلي."
          : "If you are unsure what to do about a missed dose, please consult your doctor or pharmacist.")
      );
    }

    default:
      return null;
  }
};


const getChatbotCaregiverReply = async (
  patientEmail,
  language
) => {
  const isArabic = language === "ar";

  // Find the currently accepted caregiver.
  const activeLink =
    await CaregiverLinkModel.findOne({
      patientEmail,
      status: "Accepted",
    }).lean();

  if (activeLink) {

    const caregiver = await UserModel.findOne({
      email: activeLink.caregiverEmail,
      role: "caregiver",
    })
      .select("name")
      .lean();

    if (!caregiver) {
      return isArabic
        ? "يوجد ارتباط مسجل، ولكن لم أتمكن من تحميل بيانات مقدم الرعاية."
        : "A caregiver connection is recorded, but I could not load the caregiver's information.";
    }

    return isArabic
      ? `مقدم الرعاية المرتبط بحسابك هو ${caregiver.name}.\n\nحالة الارتباط: نشط.\n\nيمكنك التواصل مع مقدم الرعاية من خلال بطاقة مقدم الرعاية في لوحة التحكم.`
      : `Your linked caregiver is ${caregiver.name}.\n\nConnection status: Active.\n\nYou can contact your caregiver through the caregiver card on your dashboard.`;
  }

  // Check whether there are pending requests.
  const pendingCount =
    await CaregiverLinkModel.countDocuments({
      patientEmail,
      status: "Pending",
    });

  if (pendingCount > 0) {
    return isArabic
      ? `لا يوجد مقدم رعاية مرتبط بحسابك حاليًا.\n\nعدد طلبات الارتباط قيد الانتظار: ${pendingCount}.\n\nيمكنك متابعة الطلبات من صفحة مقدمي الرعاية.`
      : `You do not currently have an active caregiver.\n\nPending connection requests: ${pendingCount}.\n\nYou can check your requests on the caregiver page.`;
  }

  return isArabic
    ? "لا يوجد مقدم رعاية مرتبط بحسابك حاليًا، ولا توجد طلبات ارتباط قيد الانتظار. يمكنك البحث عن مقدم رعاية وإرسال طلب ارتباط من خلال صفحة مقدمي الرعاية."
    : "You do not currently have a linked caregiver or any pending connection requests. You can search for a caregiver and send a connection request through the caregiver page.";
};


const getPersonalizedChatbotReply = (
  intent,
  language,
  name,
  defaultReply
) => {
  const firstName = String(name || "")
    .trim()
    .split(/\s+/)[0];

  if (!firstName) return defaultReply;

  const replies = {

    GREETING: {
      en: `Hello, ${firstName}! 💙 I'm Medi, your MediMind assistant. How can I help you today?`,
      ar: `مرحبًا يا ${firstName}! 💙 أنا ميدي، مساعدك في ميدي مايند. كيف يمكنني مساعدتك اليوم؟`,
    },

    ISLAMIC_GREETING: {
      en: `Wa Alaikum Assalam Wa Rahmatullahi Wa Barakatuh, ${firstName}! 💙 How can I help you today?`,
      ar: `وعليكم السلام ورحمة الله وبركاته يا ${firstName}! 💙 كيف يمكنني مساعدتك اليوم؟`,
    },

    GOOD_MORNING: {
      en: `Good morning, ${firstName}! ☀️ Wishing you a lovely day. How can I help you?`,
      ar: `صباح النور يا ${firstName}! ☀️ أتمنى لك يومًا جميلًا. كيف يمكنني مساعدتك؟`,
    },

    GOOD_AFTERNOON: {
      en: `Good afternoon, ${firstName}! 💙 How can I help you today?`,
      ar: `طاب نهارك يا ${firstName}! 💙 كيف يمكنني مساعدتك اليوم؟`,
    },

    GOOD_EVENING: {
      en: `Good evening, ${firstName}! 🌷 How can I help you?`,
      ar: `مساء النور يا ${firstName}! 🌷 كيف يمكنني مساعدتك؟`,
    },

    GOOD_NIGHT: {
      en: `Good night, ${firstName}! 🌙 Wishing you a peaceful rest.`,
      ar: `ليلة سعيدة يا ${firstName}! 🌙 أتمنى لك نومًا هادئًا ومريحًا.`,
    },

    GOODBYE: {
      en: `Goodbye, ${firstName}! 💙 I'll be here whenever you need help with MediMind.`,
      ar: `في أمان الله يا ${firstName}! 💙 أنا هنا متى ما احتجت إلى المساعدة في استخدام ميدي مايند.`,
    },

    THANK_YOU: {
      en: `You're always welcome, ${firstName}! 💙`,
      ar: `العفو يا ${firstName}! 💙 يسعدني دائمًا مساعدتك.`,
    },

    COMPLIMENT: {
      en: `Thank you for your kind words, ${firstName}! 💙`,
      ar: `شكرًا على كلماتك الجميلة يا ${firstName}! 💙`,
    },

    APOLOGY: {
      en: `No worries, ${firstName}! How can I help you?`,
      ar: `لا بأس يا ${firstName}! كيف يمكنني مساعدتك؟`,
    },

  };

  return replies[intent]?.[language] || defaultReply;
};


const getChatbotLinkedPatientReply = async (
  caregiverEmail,
  intent,
  language
) => {
  const isArabic = language === "ar";

  // Retrieve only accepted patient connections.
  const links = await CaregiverLinkModel.find({
    caregiverEmail,
    status: "Accepted",
  })
    .select("patientEmail")
    .lean();

  const patientEmails = [
    ...new Set(
      links.map((link) => link.patientEmail)
        .filter(Boolean)
    ),
  ];

  const patients = await UserModel.find({
    email: { $in: patientEmails },
    role: "patient",
  })
    .select("name email")
    .lean();

  if (!patients.length) {
    return isArabic
      ? "لا يوجد مريض مرتبط بحسابك حاليًا. يمكنك إدارة طلبات الارتباط من لوحة تحكم مقدم الرعاية."
      : "You do not currently have any linked patients. You can manage connection requests through your Caregiver Dashboard.";
  }

  // Return actual patient names and count.
  if (intent === "LINKED_PATIENTS") {
    const names = patients
      .map((patient) => `• ${patient.name}`)
      .join("\n");

    return isArabic
      ? `عدد المرضى المرتبطين بحسابك: ${patients.length}\n\n${names}\n\nحالة الارتباط: نشط. 💙`
      : `Number of linked patients: ${patients.length}\n\n${names}\n\nConnection status: Active. 💙`;
  }

  // MediMind supports one-to-one caregiver linking.
  if (patients.length !== 1) {
    return isArabic
      ? "يرجى مراجعة ارتباطات المرضى من لوحة التحكم."
      : "Please review your patient connections through your dashboard.";
  }

  const patient = patients[0];

  // Retrieve today's recorded doses.
  const doses = await getChatbotTodayDoses(
    patient.email
  );

  // Verify that the connection remains accepted.
  const activeLink = await CaregiverLinkModel.exists({
    caregiverEmail,
    patientEmail: patient.email,
    status: "Accepted",
  });

  if (!activeLink) {
    return isArabic
      ? "لم يعد هذا المريض مرتبطًا بحسابك."
      : "This patient is no longer linked to your account.";
  }

  const formatDose = (dose) =>
    isArabic
      ? `• ${dose.medicationName}\nالجرعة المسجلة: ${dose.dosage}\nالموعد: ${dose.scheduledTime}`
      : `• ${dose.medicationName}\nRecorded dosage: ${dose.dosage}\nTime: ${dose.scheduledTime}`;

  // Patient's missed doses.
  if (intent === "PATIENT_MISSED_DOSES") {
    const missed = doses.filter(
      (dose) => dose.status === "Missed"
    );

    if (!missed.length) {
      return isArabic
        ? `لا توجد جرعات مسجلة كفائتة لدى ${patient.name} اليوم. 💙`
        : `${patient.name} has no doses recorded as missed today. 💙`;
    }

    return (
      (isArabic
        ? `المريض: ${patient.name}\nعدد الجرعات المسجلة كفائتة اليوم: ${missed.length}`
        : `Patient: ${patient.name}\nDoses recorded as missed today: ${missed.length}`) +
      "\n\n" +
      missed.map(formatDose).join("\n\n") +
      "\n\n" +
      (isArabic
        ? "يرجى استشارة الطبيب أو الصيدلي إذا لم تكن متأكدًا من كيفية التعامل مع الجرعات الفائتة."
        : "Consult a doctor or pharmacist if you are unsure what to do about missed doses.")
    );
  }

  // Patient's next scheduled dose today.
  if (intent === "PATIENT_NEXT_DOSE") {
    const currentTime =
      new Intl.DateTimeFormat("en-GB", {
        timeZone: "Asia/Muscat",
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
      }).format(new Date());

    const upcoming = doses
      .filter(
        (dose) =>
          dose.status === "Upcoming" &&
          dose.scheduledTime >= currentTime
      )
      .sort((a, b) =>
        a.scheduledTime.localeCompare(
          b.scheduledTime
        )
      );

    if (!upcoming.length) {
      return isArabic
        ? `لا توجد جرعات قادمة مسجلة لدى ${patient.name} اليوم.`
        : `${patient.name} has no upcoming doses in today's records.`;
    }

    const nextTime = upcoming[0].scheduledTime;

    const nextDoses = upcoming.filter(
      (dose) => dose.scheduledTime === nextTime
    );

    return (
      (isArabic
        ? `المريض: ${patient.name}\nموعد الجرعة القادمة: ${nextTime}`
        : `Patient: ${patient.name}\nNext scheduled dose time: ${nextTime}`) +
      "\n\n" +
      nextDoses.map(formatDose).join("\n\n")
    );
  }

  return isArabic
    ? "يرجى مراجعة لوحة التحكم."
    : "Please check your dashboard.";
};

app.post("/ml/chatbot", async (req, res) => {
  try {
    const {
      message,
      language = "en",
      role,
    } = req.body || {};

    // Validate the user's message.
    if (
      typeof message !== "string" ||
      !message.trim() ||
      message.length > 500
    ) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid question.",
      });
    }

    // Automatically detect the message language.
    const selectedLanguage =
      /\p{Script=Arabic}/u.test(message)
        ? "ar"
        : /[a-zA-Z]/.test(message)
          ? "en"
          : language === "ar"
            ? "ar"
            : "en";

    const isArabic = selectedLanguage === "ar";

    // Role is used for general guidance only.
    // It must not authorize access to personal records.
    const selectedRole =
      role === "caregiver" ? "caregiver" : "patient";

    // Identify the user's intention.
    const result = predictChatbotIntent(message);

   const caregiverDynamicIntents = [
  "LINKED_PATIENTS",
  "PATIENT_MISSED_DOSES",
  "PATIENT_NEXT_DOSE",
];

const dynamicIntents = [
  "NEXT_DOSE",
  "TODAY_MEDICATIONS",
  "REMAINING_DOSES",
  "MISSED_DOSES",
  "CAREGIVER_STATUS",
  ...caregiverDynamicIntents,
];

    // Handle uncertain predictions.
    if (result.needsConfirmation) {
      return res.json({
        success: true,
        intent: "UNKNOWN",
        suggestedIntent: result.suggestedIntent,
        needsConfirmation: true,
        score: result.score,
        language: selectedLanguage,

        reply: isArabic
          ? "لم أفهم سؤالك بشكل كافٍ. هل يمكنك توضيح ما تحتاج إليه؟ يمكنك سؤالي عن أدويتك أو جدول الجرعات أو خصائص ميدي مايند."
          : "I'm not quite sure what you mean. Could you tell me a little more? You can ask me about your medications, schedule, or MediMind features.",
      });
    }

  
    // Dynamic personalized responses.
    if (dynamicIntents.includes(result.intent)) {

      res.set("Cache-Control", "no-store");

      // Verify the signed-in user's identity.
      const authenticatedUser =
        await getAuthenticatedChatbotUser(req);

      if (!authenticatedUser) {
        return res.status(401).json({
          success: false,
          intent: result.intent,
          language: selectedLanguage,
          reply: isArabic
            ? "يرجى تسجيل الخروج ثم تسجيل الدخول مرة أخرى حتى أتمكن من عرض معلوماتك الشخصية بأمان."
            : "Please log out and log in again so I can securely access your personal records.",
        });
      }

      // Personalized caregiver responses.
if (
  caregiverDynamicIntents.includes(result.intent)
) {
  if (authenticatedUser.role !== "caregiver") {
    return res.json({
      success: true,
      intent: result.intent,
      language: selectedLanguage,
      reply: isArabic
        ? "هذه الميزة مخصصة لحسابات مقدمي الرعاية."
        : "This feature is available for caregiver accounts.",
    });
  }

  const reply = await getChatbotLinkedPatientReply(
    authenticatedUser.email,
    result.intent,
    selectedLanguage
  );

  return res.json({
    success: true,
    intent: result.intent,
    score: result.score,
    language: selectedLanguage,
    source: "database",
    reply,
  });
}

      // Personal medication records are patient-only.
      if (authenticatedUser.role !== "patient") {
        return res.json({
          success: true,
          intent: result.intent,
          language: selectedLanguage,
          reply: isArabic
            ? "هذه الميزة مخصصة لحسابات المرضى. يمكنك متابعة المريض المرتبط بك من لوحة تحكم مقدم الرعاية."
            : "This feature is available for patient accounts. You can view your linked patient through the caregiver dashboard.",
        });
      }


if (result.intent === "CAREGIVER_STATUS") {

  const reply = await getChatbotCaregiverReply(
    authenticatedUser.email,
    selectedLanguage
  );

  return res.json({
    success: true,
    intent: result.intent,
    score: result.score,
    language: selectedLanguage,
    source: "database",
    reply,
  });
}


const supportedMedicationIntents = [
  "NEXT_DOSE",
  "TODAY_MEDICATIONS",
  "REMAINING_DOSES",
  "MISSED_DOSES",
];

      if (
        supportedMedicationIntents.includes(
          result.intent
        )
      ) {
        // Retrieve only the authenticated patient's records.
        const doses = await getChatbotTodayDoses(
          authenticatedUser.email
        );

        const reply = getChatbotMedicationReply(
          result.intent,
          doses,
          selectedLanguage
        );

        return res.json({
          success: true,
          intent: result.intent,
          score: result.score,
          language: selectedLanguage,
          source: "database",
          reply,
        });
      }


      return res.json({
        success: true,
        intent: result.intent,
        language: selectedLanguage,
        reply: isArabic
          ? "يمكنك مراجعة هذه المعلومات من لوحة التحكم الخاصة بك."
          : "You can review this information in your dashboard.",
      });
    }


    const answer = chatbotAnswers[result.intent];

    // Handle unsupported or unrelated questions.
    if (
      result.intent === "UNKNOWN" ||
      !answer ||
      !answer.roles.includes(selectedRole)
    ) {
      return res.json({
        success: true,
        intent: "UNKNOWN",
        score: result.score,
        language: selectedLanguage,

       reply: isArabic
  ? "عذرًا، لم أفهم سؤالك بشكل كافٍ. هل يمكنك إعادة صياغته؟ يمكنني مساعدتك في استخدام ميدي مايند وعرض المعلومات المسموح لك بالاطلاع عليها."
  : "Sorry, I didn't quite understand your question. Could you rephrase it? I can help you use MediMind and access information you are authorized to view.",
      });
    }


const personalIntents = [
  "GREETING",
  "ISLAMIC_GREETING",
  "GOOD_MORNING",
  "GOOD_AFTERNOON",
  "GOOD_EVENING",
  "GOOD_NIGHT",
  "GOODBYE",
  "THANK_YOU",
  "COMPLIMENT",
  "APOLOGY",
];

let reply = answer[selectedLanguage];

if (personalIntents.includes(result.intent)) {

  const authenticatedUser =
    await getAuthenticatedChatbotUser(req);

  if (authenticatedUser) {

    res.set("Cache-Control", "no-store");

    reply = getPersonalizedChatbotReply(
      result.intent,
      selectedLanguage,
      authenticatedUser.name,
      reply
    );
  }
}

return res.json({
  success: true,
  intent: result.intent,
  score: result.score,
  source: result.source,
  language: selectedLanguage,
  reply,
});


  } catch (error) {
    console.error("MediMind Chatbot error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to process chatbot request.",
    });
  }
});



app.post("/ml/classify-prescription", (req, res) => {
  try {
    const { text } = req.body;

    if (
      typeof text !== "string" ||
      !text.trim() ||
      text.length > 10000
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide valid prescription text.",
      });
    }

    const predictions = classifyPrescriptionText(text);

    return res.json({
      success: true,
      algorithm: "TF-IDF + Logistic Regression",
      predictions,
    });
  } catch (error) {
    console.error("Prescription ML error:", error);

    return res.status(500).json({
      success: false,
      message: "Prescription classification failed.",
    });
  }
});

// Add medication
app.post("/medications",
  upload.single("prescription"),
  async (req, res) => {
    try {
      const {
        userEmail,
        medicationName,
        medicationCatalogId,
        confirmSimilarMedication,
        medicationForm,
        topicalDosage,
        dosage,
        frequency,
        timing,
        timingOffsetMinutes,
        reminderTimes,
        startDate,
        weeklyDay,
        endDate,
        isActive,
        instructions,
      } = req.body;

      // Find the selected medication in the Oman catalog
      const catalogId = String(
        medicationCatalogId || ""
      ).trim();

      const catalogMedication = catalogId
        ? omanMedications.find(
          (medication) =>
            String(medication.id) === catalogId
        )
        : null;

      if (catalogId && !catalogMedication) {
        return res.status(400).send({
          success: false,
          message:
            "The selected medication was not found in the Oman medication database. Please select it again.",
        });
      }

      if (
        !userEmail ||
        !medicationName ||
        !medicationForm ||
        !dosage ||
        !frequency ||
        !timing ||
        !startDate ||
        !endDate
      ) {
        return res.status(400).send({
          message:
            "Please complete all required medication fields",
        });
      }



      const patientMedicationName = String(medicationName)
        .trim()
        .toLowerCase();

      const patientMatchingMedications = omanMedications.filter(
        (medication) =>
          String(medication.tradeName || "").trim().toLowerCase() ===
          patientMedicationName
      );

      const patientFormKeywords = {
        Tablet: ["tablet"],
        Capsule: ["capsule"],
        Injection: ["injection", "injectable"],
        "Cream/Ointment": ["cream", "ointment"],
        Inhaler: ["inhaler"],
        "Eye Drops": ["ophthalmic", "eye drop"],
        "Ear Drops": ["otic", "ear drop"],
        "Liquid/Syrup": ["syrup", "oral liquid", "oral solution"],
        Patch: ["patch"],
        Suppository: ["suppository"],
      };

      const patientRecognizedForms = new Set();

      for (const medication of patientMatchingMedications) {
        const rawForm = String(medication.dosageForm || "")
          .trim()
          .toLowerCase();

        for (const [form, keywords] of Object.entries(patientFormKeywords)) {
          if (keywords.some((keyword) => rawForm.includes(keyword))) {
            patientRecognizedForms.add(form);
          }
        }
      }

      if (
        patientRecognizedForms.size > 0 &&
        !patientRecognizedForms.has(medicationForm)
      ) {
        return res.status(400).send({
          success: false,
          message:
            "Invalid medication form. Please select a dosage form listed for this medication in the Oman medication database.",
        });
      }

      const validDosageUnits = [
  "mg", "g", "mcg", "ml", "IU",
  "tablet", "tablets",
  "capsule", "capsules",
  "drop", "drops",
  "units",
  "puff", "puffs",
  "patch", "patches",
  "application", "applications",
  "suppository", "suppositories",
];

      const medicationDosageUnits = {
        Tablet: ["tablet", "tablets", "mg", "mcg"],
        Capsule: ["capsule", "capsules", "mg", "mcg"],
        Injection: ["units", "ml", "mg", "mcg"],
        "Cream/Ointment": ["g", "mg", "application", "applications"],
        Inhaler: ["puff", "puffs"],
        "Eye Drops": ["drop", "drops"],
        "Ear Drops": ["drop", "drops"],
        "Liquid/Syrup": ["ml", "mg"],
        Patch: ["patch", "patches"],
        Suppository: ["suppository", "suppositories"],
        Other: validDosageUnits,
      };

      if (!Object.hasOwn(medicationDosageUnits, medicationForm)) {
        return res.status(400).send({
          success: false,
          message: "Please select a valid medication form.",
        });
      }

      const dosageMatch = String(dosage || "")
        .trim()
        .match(/^(\d+(?:\.\d+)?)\s+([a-zA-Z]+)$/);

      if (!dosageMatch) {
        return res.status(400).send({
          success: false,
          message: "Please enter a valid dosage amount and unit.",
        });
      }

      const dosageAmount = Number(dosageMatch[1]);
      const dosageUnit = dosageMatch[2];

      if (!medicationDosageUnits[medicationForm].includes(dosageUnit)) {
        return res.status(400).send({
          success: false,
          message: "Dosage unit is not valid for the selected medication form.",
        });
      }

      if (
        !Number.isFinite(dosageAmount) ||
        dosageAmount <= 0 ||
        !validDosageUnits.includes(dosageUnit)
      ) {
        return res.status(400).send({
          success: false,
          message: "Dosage must be greater than zero and use a valid unit.",
        });
      }

      const isMealTiming = [
        "Before Meal",
        "With Meal",
        "After Meal",
      ].includes(timing);


      let parsedTimingOffsetMinutes =
        Number(timingOffsetMinutes || 0);

      if (
        Number.isNaN(parsedTimingOffsetMinutes) ||
        parsedTimingOffsetMinutes < 0
      ) {
        return res.status(400).send({
          message:
            "Please enter a valid timing offset",
        });
      }

      if (timing === "With Meal") {
        parsedTimingOffsetMinutes = 0;
      }

      let parsedReminderTimes = [];

      if (reminderTimes) {
        try {
          parsedReminderTimes =
            JSON.parse(reminderTimes);

          if (
            !Array.isArray(
              parsedReminderTimes
            )
          ) {
            parsedReminderTimes = [];
          }
        } catch (error) {
          return res.status(400).send({
            message:
              "Reminder times are not formatted correctly",
          });
        }
      }

      if (
        frequency !== "As needed" &&
        parsedReminderTimes.length === 0
      ) {
        return res.status(400).send({
          message:
            "Please provide at least one reminder time",
        });
      }

      const hasEmptyReminderTime =
        parsedReminderTimes.some(
          (reminderTime) =>
            !reminderTime ||
            !reminderTime.trim()
        );

      if (hasEmptyReminderTime) {
        return res.status(400).send({
          message:
            "Please complete all reminder times",
        });
      }

      const uniqueReminderTimes = [
        ...new Set(parsedReminderTimes),
      ];

      if (
        uniqueReminderTimes.length !==
        parsedReminderTimes.length
      ) {
        return res.status(400).send({
          message:
            "Please select a different time for each dose",
        });
      }


      const scheduleValidation = validateMedicationSchedule(
        frequency,
        parsedReminderTimes
      );

      if (!scheduleValidation.valid) {
        return res.status(400).send({
          success: false,
          message: scheduleValidation.message,
        });
      }

      const parsedStartDate =
        new Date(startDate);

      if (
        Number.isNaN(
          parsedStartDate.getTime()
        )
      ) {
        return res.status(400).send({
          message:
            "Please select a valid medication start date",
        });
      }

      const patientMedications = await MedicationModel.find({
        userEmail: {
          $regex: `^${String(userEmail).trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`,
          $options: "i",
        },
      });

      const exactDuplicate = patientMedications.find(
        (existingMedication) =>
          String(existingMedication.medicationName || "")
            .trim()
            .toLowerCase() ===
          String(medicationName || "")
            .trim()
            .toLowerCase()
      );

      if (exactDuplicate) {
        return res.status(409).json({
          success: false,
          message:
            "This medication is already in your medication list. Please edit the existing medication instead of adding it again.",
        });
      }

      // Compare the selected catalog medication with existing medications.
      // Do not block or warn yet.
      const ingredientMatches = catalogMedication
        ? patientMedications
          .map((existingMedication) => ({
            medicationName: existingMedication.medicationName,
            sharedIngredients: findSharedIngredients(
              catalogMedication,
              existingMedication
            ),
          }))
          .filter(
            (result) => result.sharedIngredients.length > 0
          )
        : [];

      const similarNameMatches = patientMedications
        .filter((existingMedication) => {
          const existingName = normalizeMedicationName(
            existingMedication.medicationName
          );

          const newName = normalizeMedicationName(medicationName);

          if (existingName.length < 5 || newName.length < 5) {
            return false;
          }

          const distance = medicationNameDistance(
            existingName,
            newName
          );

          const maxDistance = Math.max(
            2,
            Math.floor(Math.max(existingName.length, newName.length) * 0.3)
          );

          return distance > 0 && distance <= maxDistance;
        })
        .map((existingMedication) => ({
          medicationName: existingMedication.medicationName,
          sharedIngredients: [],
        }));

      // Allow the patient to confirm and continue.


      const normalizedMedicationName = medicationName.trim();

      const existingMedications = await MedicationModel.find({
        userEmail: {
          $regex: `^${userEmail.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`,
          $options: "i",
        },
        medicationName: {
          $regex: `^${normalizedMedicationName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`,
          $options: "i",
        },
      });

      if (
        existingMedications.some(
          (med) =>
            med.dosage?.trim().toLowerCase() ===
            dosage?.trim().toLowerCase() &&
            med.medicationForm?.trim().toLowerCase() ===
            medicationForm?.trim().toLowerCase()
        )
      ) {
        return res.status(409).send({
          success: false,
          message:
            "This medication has already been added. Please edit the existing medication instead.",
        });
      }

      const hasIngredientWarning = ingredientMatches.length > 0;
      const hasSimilarNameWarning = similarNameMatches.length > 0;

      if (
        (hasIngredientWarning || hasSimilarNameWarning) &&
        String(confirmSimilarMedication) !== "true"
      ) {
        return res.status(409).json({
          success: false,
          requiresConfirmation: true,
          warningType:
            hasIngredientWarning && hasSimilarNameWarning
              ? "MULTIPLE_WARNINGS"
              : hasIngredientWarning
                ? "DUPLICATE_INGREDIENT"
                : "SIMILAR_NAME",
          message:
            hasIngredientWarning && hasSimilarNameWarning
              ? "This medication may share an active ingredient with an existing medication and has a similar name. Please review both warnings before continuing."
              : hasIngredientWarning
                ? "This medication may contain an active ingredient already present in your medication list. Please review before continuing."
                : "This medication has a name similar to an existing medication. Please verify that you selected the correct medication.",
          addingMedication: {
  medicationName: medicationName.trim(),
  strength: catalogMedication?.medicationStrength || "",
},


matches: [
  ...ingredientMatches,
  ...similarNameMatches,
].reduce((unique, match) => {
  const existing = unique.find(
    (item) => item.medicationName === match.medicationName
  );

  if (existing) {
    existing.sharedIngredients = [
      ...new Set([
        ...(existing.sharedIngredients || []),
        ...(match.sharedIngredients || []),
      ]),
    ];
  } else {
    unique.push({ ...match });
  }

  return unique;
}, []),
 });
      }


      const prescriptionImage = req.file
        ? `/uploads/${req.file.filename}`
        : "";



      const validWeekdays = [
        "Sunday",
        "Monday",
        "Tuesday",
        "Wednesday",
        "Thursday",
        "Friday",
        "Saturday",
      ];

      let parsedWeeklyDays = [];

      if (frequency === "Weekly") {
        try {
          parsedWeeklyDays =
            typeof weeklyDay === "string"
              ? JSON.parse(weeklyDay)
              : weeklyDay;
        } catch {
          return res.status(400).send({
            success: false,
            message: "Weekly days are not formatted correctly.",
          });
        }

        if (
          !Array.isArray(parsedWeeklyDays) ||
          parsedWeeklyDays.length === 0 ||
          parsedWeeklyDays.some(
            (day) => !validWeekdays.includes(day)
          ) ||
          new Set(parsedWeeklyDays).size !== parsedWeeklyDays.length
        ) {
          return res.status(400).send({
            success: false,
            message: "Please select valid, non-duplicate weekly days.",
          });
        }
      } else if (weeklyDay !== undefined && weeklyDay !== "") {
        return res.status(400).send({
          success: false,
          message: "Weekly days are only allowed for weekly medications.",
        });
      }


      const parsedEndDate = endDate ? new Date(endDate) : null;
      const parsedStartDateForValidation = new Date(startDate);

      if (
        Number.isNaN(parsedStartDateForValidation.getTime()) ||
        (parsedEndDate && Number.isNaN(parsedEndDate.getTime()))
      ) {
        return res.status(400).send({
          success: false,
          message: "Please enter valid medication dates.",
        });
      }

      // Today's date in Oman (YYYY-MM-DD)
      const omanDateParts = new Intl.DateTimeFormat("en-GB", {
        timeZone: "Asia/Muscat",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).formatToParts(new Date());

      const getOmanPart = (type) =>
        omanDateParts.find((part) => part.type === type)?.value;

      const todayInOman = [
        getOmanPart("year"),
        getOmanPart("month"),
        getOmanPart("day"),
      ].join("-");

      if (startDate < todayInOman) {
        return res.status(400).send({
          success: false,
          message: "Medication start date cannot be in the past.",
        });
      }

      if (parsedEndDate && parsedEndDate < parsedStartDateForValidation) {
        return res.status(400).send({
          success: false,
          message: "End date cannot be earlier than start date.",
        });
      }


      const newMedication =
        new MedicationModel({
          userEmail: userEmail.trim(),

          medicationName:
            medicationName.trim(),

          medicationCatalogId: catalogMedication?.id || "",

          activeIngredient1: catalogMedication?.activeIngredient1 || "",

          activeIngredient2: catalogMedication?.activeIngredient2 || "",

          medicationForm: medicationForm,
          topicalDosage:
            medicationForm === "Cream/Ointment"
              ? String(topicalDosage || "").trim()
              : "",

          dosage: dosage.trim(),

          frequency:
            frequency.trim(),

          timing: timing.trim(),

          timingOffsetMinutes:
            parsedTimingOffsetMinutes,

          reminderTimes:
            uniqueReminderTimes,

          startDate:
            parsedStartDate,

          isActive:
            isActive === "false"
              ? false
              : true,

          weeklyDay: frequency === "Weekly" ? parsedWeeklyDays : [],
          endDate: parsedEndDate,

          instructions:
            instructions?.trim() || "",

          prescriptionImage,
        });

      await newMedication.save();

      res.send({
        success: true,
        message:
          "Medication saved successfully",
        medication:
          newMedication,
      });
    } catch (error) {
      console.error(
        "Medication Save Error:",
        error
      );

      res.status(500).send({
        success: false,
        message:
          "Medication save error: " +
          error.message,
      });
    }
  }
);
// Get medications for one user
app.get("/medications/:userEmail", async (req, res) => {
  try {
    const { userEmail } = req.params;

    const medications = await MedicationModel.find({
      userEmail,
    });

    res.send({
      medications,
      message: "Medications fetched successfully",
    });
  } catch (error) {
    console.log("Medication Fetch Error:", error);

    res.status(500).send({
      medications: [],
      message: "Medication fetch error: " + error.message,
    });
  }
});


 // Delete medication — only if inactive
app.delete("/medications/:id", async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid medication ID.",
      });
    }

    const medication = await MedicationModel.findById(id);

    if (!medication) {
      return res.status(404).json({
        success: false,
        message: "Medication not found.",
      });
    }

    // Prevent deleting active medications.
    if (medication.isActive !== false) {
      return res.status(409).json({
        success: false,
        message:
          "Cannot delete an active medication. Please deactivate it in Edit Medication first.",
      });
    }

    // Delete only when the medication is still inactive.
    const deletedMedication =
      await MedicationModel.findOneAndDelete({
        _id: id,
        isActive: false,
      });

    if (!deletedMedication) {
      return res.status(409).json({
        success: false,
        message:
          "Medication status changed. Please refresh and try again.",
      });
    }

    // Remove upcoming reminders, but preserve dose history.
    await DoseRecordModel.deleteMany({
      medicationId: id,
      status: "Upcoming",
    });

    return res.json({
      success: true,
      message: "Medication deleted successfully",
    });
  } catch (error) {
    console.error("Medication Delete Error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to delete medication.",
    });
  }
});



// Get one medication by ID
app.get("/medications/item/:id", async (req, res) => {
  try {
    const medication = await MedicationModel.findById(req.params.id);

    if (!medication) {
      return res.status(404).send({
        message: "Medication not found",
      });
    }

    res.send({
      medication,
      message: "Medication fetched successfully",
    });
  } catch (error) {
    console.log("Medication Fetch Error:", error);

    res.status(500).send({
      message: "Medication fetch error: " + error.message,
    });
  }
});

// Update medication

app.put("/medications/:id", async (req, res) => {
  try {
    const {
      medicationName,
      dosage,
      frequency,
      timing,
      timingOffsetMinutes,
      reminderTimes,
      startDate,
      weeklyDay,
      endDate,
      isActive,
      instructions,
      prescriptionImage,
    } = req.body;

    // 1. Check required fields
    if (
      typeof medicationName !== "string" ||
      !medicationName.trim() ||
      typeof dosage !== "string" ||
      !dosage.trim() ||
      typeof frequency !== "string" ||
      !frequency.trim() ||
      typeof timing !== "string" ||
      !timing.trim() ||
      !startDate
    ) {
      return res.status(400).send({
        success: false,
        message: "Please complete all required medication fields.",
      });
    }

    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).send({
        success: false,
        message: "Invalid medication ID.",
      });
    }

    // 2. Find existing medication
    const currentMedication = await MedicationModel.findById(
      req.params.id
    );

    if (!currentMedication) {
      return res.status(404).send({
        success: false,
        message: "Medication not found.",
      });
    }

    // Prevent changing medication identity during editing
if (
  medicationName.trim() !== currentMedication.medicationName ||
  req.body.medicationForm !== currentMedication.medicationForm
) {
  return res.status(400).json({
    success: false,
    message:
      "Medication name and form cannot be changed. Please add a new medication instead.",
  });
}

    const normalizedDatabaseMedicationName = medicationName.trim();
    const normalizedFrequency = frequency.trim();
    const normalizedTiming = timing.trim();

    // 3. Prevent duplicate medication names
    const escapedName = normalizedDatabaseMedicationName.replace(
      /[.*+?^${}()|[\]\\]/g,
      "\\$&"
    );

    const duplicateMedication = await MedicationModel.findOne({
      _id: { $ne: currentMedication._id },
      userEmail: currentMedication.userEmail,
      medicationName: {
        $regex: `^${escapedName}$`,
        $options: "i",
      },
    });

    if (duplicateMedication) {
      return res.status(409).send({
        success: false,
        message:
          "This medication has already been added. Please edit the existing medication instead.",
      });
    }
    const validMedicationForms = [
      "Tablet",
      "Capsule",
      "Injection",
      "Cream/Ointment",
      "Inhaler",
      "Eye Drops",
      "Ear Drops",
      "Liquid/Syrup",
      "Patch",
      "Suppository",
      "Other",
    ];

    const medicationDosageUnits = {
      Tablet: ["tablet", "tablets", "mg", "mcg"],
      Capsule: ["capsule", "capsules", "mg", "mcg"],
      Injection: ["units", "ml", "mg", "mcg"],
      "Cream/Ointment": ["g", "mg", "application", "applications"],
      Inhaler: ["puff", "puffs"],
      "Eye Drops": ["drop", "drops"],
      "Ear Drops": ["drop", "drops"],
      "Liquid/Syrup": ["ml", "mg"],
      Patch: ["patch", "patches"],
      Suppository: ["suppository", "suppositories"],
      Other: [
        "mg", "g", "mcg", "ml", "units",
        "tablet", "tablets",
        "capsule", "capsules",
        "drop", "drops",
        "puff", "puffs",
        "patch", "patches",
        "application", "applications",
        "suppository", "suppositories",
      ],
    };

    if (!validMedicationForms.includes(req.body.medicationForm)) {
      return res.status(400).json({
        message: "Please select a valid medication form.",
      });
    }
    // 4. Validate dosage
    const validDosageUnits = [
      "mg", "g", "mcg", "ml",
      "tablet", "tablets",
      "capsule", "capsules",
      "drop", "drops",
      "unit", "units",
      "puff", "puffs",
      "patch", "patches",
      "suppository", "suppositories",
      "application", "applications",
    ];

    const dosageMatch = dosage.trim().match(
      /^(\d+(?:\.\d+)?)\s+([a-zA-Z]+)$/
    );

    const dosageParts = dosage.trim().match(
      /^(\d+(?:\.\d+)?)\s+([a-zA-Z]+)$/
    );
    const dosageAmount = dosageParts
      ? Number(dosageParts[1])
      : NaN;

    if (!Number.isFinite(dosageAmount) || dosageAmount <= 0) {
      return res.status(400).json({
        success: false,
        message: "Dosage amount must be a valid positive number.",
      });
    }

    if (
      !dosageMatch ||
      Number(dosageMatch[1]) <= 0 ||
      !Number.isFinite(Number(dosageMatch[1])) ||
      !validDosageUnits.includes(dosageMatch[2].toLowerCase())
    ) {
      return res.status(400).send({
        success: false,
        message: "Please enter a valid dosage amount and unit.",
      });
    }



    if (
      !dosageParts ||
      Number(dosageParts[1]) <= 0 ||
      !medicationDosageUnits[req.body.medicationForm]?.includes(
        dosageParts[2]
      )
    ) {
      return res.status(400).json({
        message: "Dosage unit does not match the selected medication form.",
      });
    }

    // 5. Validate timing offset
    let parsedTimingOffsetMinutes = Number(
      timingOffsetMinutes ?? 0
    );

    if (
      !Number.isFinite(parsedTimingOffsetMinutes) ||
      parsedTimingOffsetMinutes < 0
    ) {
      return res.status(400).send({
        success: false,
        message: "Please enter a valid timing offset.",
      });
    }

    if (normalizedTiming === "With Meal") {
      parsedTimingOffsetMinutes = 0;
    }

    // 6. Parse reminder times
    let parsedReminderTimes = reminderTimes;

    if (typeof parsedReminderTimes === "string") {
      try {
        parsedReminderTimes = JSON.parse(parsedReminderTimes);
      } catch {
        return res.status(400).send({
          success: false,
          message: "Reminder times are not formatted correctly.",
        });
      }
    }

    if (!Array.isArray(parsedReminderTimes)) {
      return res.status(400).send({
        success: false,
        message: "Reminder times must be an array.",
      });
    }

    parsedReminderTimes = parsedReminderTimes.map((time) =>
      typeof time === "string" ? time.trim() : time
    );

    // 7. Validate frequency and reminder schedule
    // Reuses the function already added above POST /medications.
    const scheduleValidation = validateMedicationSchedule(
      normalizedFrequency,
      parsedReminderTimes
    );

    if (!scheduleValidation.valid) {
      return res.status(400).send({
        success: false,
        message: scheduleValidation.message,
      });
    }


    // 8. Validate weekly days
    const validWeekdays = [
      "Sunday",
      "Monday",
      "Tuesday",
      "Wednesday",
      "Thursday",
      "Friday",
      "Saturday",
    ];

    let normalizedWeeklyDay = [];

    if (normalizedFrequency === "Weekly") {
      try {
        normalizedWeeklyDay =
          typeof weeklyDay === "string"
            ? JSON.parse(weeklyDay)
            : weeklyDay;
      } catch {
        return res.status(400).send({
          success: false,
          message: "Weekly days are not formatted correctly.",
        });
      }

      if (
        !Array.isArray(normalizedWeeklyDay) ||
        normalizedWeeklyDay.length === 0 ||
        normalizedWeeklyDay.some(
          (day) => !validWeekdays.includes(day)
        ) ||
        new Set(normalizedWeeklyDay).size !== normalizedWeeklyDay.length
      ) {
        return res.status(400).send({
          success: false,
          message: "Please select valid, non-duplicate weekly days.",
        });
      }
    } else if (
      weeklyDay !== undefined &&
      weeklyDay !== null &&
      weeklyDay !== "" &&
      !(Array.isArray(weeklyDay) && weeklyDay.length === 0)
    ) {
      return res.status(400).send({
        success: false,
        message: "Weekly days are only allowed for weekly medications.",
      });
    }


    // 9. Validate start and end dates
    const isValidDateString = (value) =>
      typeof value === "string" &&
      /^\d{4}-\d{2}-\d{2}$/.test(value) &&
      !Number.isNaN(Date.parse(value)) &&
      new Date(value).toISOString().slice(0, 10) === value;

    if (!isValidDateString(startDate)) {
      return res.status(400).send({
        success: false,
        message: "Please select a valid medication start date.",
      });
    }

    if (
      endDate !== undefined &&
      endDate !== null &&
      endDate !== "" &&
      !isValidDateString(endDate)
    ) {
      return res.status(400).send({
        success: false,
        message: "Please select a valid medication end date.",
      });
    }

    const parsedStartDate = new Date(startDate);
    const parsedEndDate = endDate ? new Date(endDate) : null;

    if (parsedEndDate && parsedEndDate < parsedStartDate) {
      return res.status(400).send({
        success: false,
        message: "End date cannot be earlier than start date.",
      });
    }

    // 10. Detect schedule changes
    const newIsActive =
      typeof isActive === "boolean"
        ? isActive
        : isActive === "false"
          ? false
          : true;

    const scheduleChanged =
      currentMedication.frequency !== normalizedFrequency ||
      currentMedication.timing !== normalizedTiming ||
      Number(currentMedication.timingOffsetMinutes || 0) !==
      parsedTimingOffsetMinutes ||

      JSON.stringify(
        [...(Array.isArray(currentMedication.weeklyDay)
          ? currentMedication.weeklyDay
          : currentMedication.weeklyDay
            ? [currentMedication.weeklyDay]
            : [])].sort()
      ) !== JSON.stringify([...normalizedWeeklyDay].sort()) ||

      (currentMedication.startDate?.toISOString().slice(0, 10) || "") !==
      startDate ||
      (currentMedication.endDate?.toISOString().slice(0, 10) || null) !==
      (endDate || null) ||
      JSON.stringify(currentMedication.reminderTimes || []) !==
      JSON.stringify(parsedReminderTimes) ||
      currentMedication.isActive !== newIsActive;

    // 11. Update medication
    const updatedMedication =
      await MedicationModel.findByIdAndUpdate(
        req.params.id,
        {
          $set: {
            dosage: dosage.trim(),
            topicalDosage:
              req.body.medicationForm === "Cream/Ointment"
                ? (req.body.topicalDosage || "").trim()
                : "",
            frequency: normalizedFrequency,
            timing: normalizedTiming,
            timingOffsetMinutes: parsedTimingOffsetMinutes,
            reminderTimes: parsedReminderTimes,
            startDate: parsedStartDate,
            weeklyDay: normalizedWeeklyDay,
            endDate: parsedEndDate,
            isActive: newIsActive,
            instructions: instructions?.trim() || "",
            prescriptionImage:
              prescriptionImage ||
              currentMedication.prescriptionImage ||
              "",
          },
        },
        {
          returnDocument: "after",
          runValidators: true,
        }
      );

    // 12. Remove outdated upcoming dose records
    if (scheduleChanged) {
      await DoseRecordModel.deleteMany({
        medicationId: req.params.id,
        status: "Upcoming",
      });
    }

    return res.send({
      success: true,
      message: "Medication updated successfully.",
      medication: updatedMedication,
    });

  } catch (error) {
    console.error("Medication Update Error:", error);

    return res.status(500).send({
      success: false,
      message: "Medication update error: " + error.message,
    });
  }
});


// Request Account Deletion
app.post("/account/deletion-request", async (req, res) => {
  try {
    const { email, password } = req.body;

    if (
      typeof email !== "string" ||
      !email.trim() ||
      typeof password !== "string" ||
      !password
    ) {
      return res.status(400).json({
        success: false,
        message: "Email and password are required.",
      });
    }

    const user = await UserModel.findOne({
      email: email.trim().toLowerCase(),
      role: { $in: ["patient", "caregiver"] },
    });

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "Account not found.",
      });
    }

    const passwordMatches = await bcrypt.compare(
      password,
      user.password
    );

    if (!passwordMatches) {
      return res.status(401).json({
        success: false,
        message: "Incorrect password.",
      });
    }

    if (user.accountDeletionStatus === "Pending") {
      return res.status(409).json({
        success: false,
        message: "Your deletion request is already pending.",
      });
    }

    user.accountDeletionStatus = "Pending";
    await user.save();

    return res.status(200).json({
      success: true,
      message: "Your account deletion request has been submitted.",
      accountDeletionStatus: "Pending",
    });
  } catch (error) {
    console.error("Account deletion request error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to submit account deletion request.",
    });
  }
});


// Update patient notification settings
app.put("/patient/notification-settings", async (req, res) => {
  try {
    const { patientEmail } = req.body;

    if (typeof patientEmail !== "string" || !patientEmail.trim()) {
      return res.status(400).json({
        success: false,
        message: "Patient email is required.",
      });
    }

    const user = await UserModel.findOne({
      email: patientEmail.trim().toLowerCase(),
      role: "patient",
    });

    if (!user || user.role !== "patient") {
      return res.status(403).json({
        success: false,
        message: "Only patients can update notification settings.",
      });
    }

    const { notificationsEnabled } = req.body;

    if (typeof notificationsEnabled !== "boolean") {
      return res.status(400).json({
        success: false,
        message: "Notification preference must be true or false.",
      });
    }

    user.notificationsEnabled = notificationsEnabled;

    await user.save();

    return res.status(200).json({
      success: true,
      message: "Notification settings saved successfully.",
      notificationsEnabled: user.notificationsEnabled,
    });
  } catch (error) {
    console.error("Notification settings error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to save notification settings.",
    });
  }
});





app.put("/patient/daily-routine", async (req, res) => {
  try {
    const { patientEmail } = req.body;

    if (typeof patientEmail !== "string" || !patientEmail.trim()) {
      return res.status(400).json({
        success: false,
        message: "Patient email is required.",
      });
    }

    const user = await UserModel.findOne({
      email: patientEmail.trim().toLowerCase(),
      role: "patient",
    });

    // 1. Check patient role.
    if (!user || user.role !== "patient") {
      return res.status(403).json({
        success: false,
        errorCode: "PATIENT_ONLY",
        message: "Only patients can update their daily routine.",
      });
    }

    const { dailyRoutine } = req.body;

    const activities = [
      "breakfast",
      "lunch",
      "dinner",
      "wake",
      "sleep",
    ];

    // 2. Check that the routine exists.
    if (
      !dailyRoutine ||
      typeof dailyRoutine !== "object" ||
      Array.isArray(dailyRoutine)
    ) {
      return res.status(400).json({
        success: false,
        errorCode: "MISSING_ROUTINE",
        message: "Daily routine is required.",
      });
    }

    const timePattern = /^([01]\d|2[0-3]):[0-5]\d$/;
    const validatedRoutine = {};
    const usedTimes = new Set();

    for (const activity of activities) {
      const time = dailyRoutine[activity];

      // 3. Check each time format.
      if (
        typeof time !== "string" ||
        !timePattern.test(time)
      ) {
        return res.status(400).json({
          success: false,
          errorCode: "INVALID_TIME",
          activity,
          message: `Please enter a valid time for ${activity}.`,
        });
      }

      // 4. Prevent duplicate times.
      if (usedTimes.has(time)) {
        return res.status(400).json({
          success: false,
          errorCode: "DUPLICATE_TIME",
          message: `${activity} has the same time as another activity.`,
        });
      }

      usedTimes.add(time);
      validatedRoutine[activity] = time;
    }


    // 5. Validate activity order, including overnight bedtime.
    const { wake, breakfast, lunch, dinner, sleep } =
      validatedRoutine;

    const daytimeOrderIsValid =
      wake < breakfast &&
      breakfast < lunch &&
      lunch < dinner;

    // Bedtime can be on the same day or after midnight.
    const bedtimeIsValid =
      sleep > dinner || sleep < wake;

    if (!daytimeOrderIsValid || !bedtimeIsValid) {
      return res.status(400).json({
        success: false,
        errorCode: "INVALID_ROUTINE_ORDER",
        message:
          "Invalid daily routine. The correct order is: Wake Up → Breakfast → Lunch → Dinner → Sleep.",
      });
    }


    // 6. Save the routine to MongoDB.
    user.dailyRoutine = validatedRoutine;
    user.routineSetupCompleted = true;
    user.routineSetupDeferred = false;

    await user.save();

    return res.status(200).json({
      success: true,
      message: "Daily routine saved successfully.",
      dailyRoutine: user.dailyRoutine,
      routineSetupCompleted: true,
      routineSetupDeferred: false,
    });
  } catch (error) {
    console.error("Daily routine error:", error);

    return res.status(500).json({
      success: false,
      errorCode: "SAVE_FAILED",
      message: "Unable to save daily routine.",
    });
  }
});




app.put("/patient/daily-routine/skip", async (req, res) => {
  try {
    const { patientEmail } = req.body;

    if (typeof patientEmail !== "string" || !patientEmail.trim()) {
      return res.status(400).json({
        success: false,
        message: "Patient email is required.",
      });
    }

    const user = await UserModel.findOne({
      email: patientEmail.trim().toLowerCase(),
      role: "patient",
    });

    if (!user || user.role !== "patient") {
      return res.status(403).json({
        success: false,
        message: "Only patients can skip daily routine setup.",
      });
    }

    if (user.routineSetupCompleted) {
      return res.status(400).json({
        success: false,
        message: "Daily routine setup is already completed.",
      });
    }

    user.routineSetupDeferred = true;

    await user.save();

    return res.status(200).json({
      success: true,
      message: "You can complete your daily routine later in Settings.",
      routineSetupCompleted: false,
      routineSetupDeferred: true,
    });
  } catch (error) {
    console.error("Skip daily routine error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to skip daily routine setup.",
    });
  }
});


 // Patient and Caregiver — Submit Feedback
app.post("/feedback/submit", async (req, res) => {
  try {
    const {
      userEmail,
      category,
      message,
      rating,
    } = req.body;

    const email = String(userEmail || "")
      .trim()
      .toLowerCase();

    const feedbackMessage = String(message || "").trim();

    const allowedCategories = [
      "General Feedback",
      "Suggestion",
      "Reminder Effectiveness",
      "Report Issue",
    ];

    if (
      !email ||
      !allowedCategories.includes(category) ||
      !feedbackMessage ||
      feedbackMessage.length > 2000
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide valid feedback details.",
      });
    }

    // Retrieve account details from the database.
    const user = await UserModel.findOne({
      email,
      role: { $in: ["patient", "caregiver"] },
    });

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "Patient or caregiver account not found.",
      });
    }

    // Reminder effectiveness applies to patients only.
    if (
      category === "Reminder Effectiveness" &&
      user.role !== "patient"
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Reminder effectiveness ratings are for patients only.",
      });
    }

    const requiresRating =
      category === "Reminder Effectiveness";

    const parsedRating =
      rating === null ||
      rating === undefined ||
      rating === ""
        ? null
        : Number(rating);

    if (
      (requiresRating && parsedRating === null) ||
      (parsedRating !== null &&
        (!Number.isInteger(parsedRating) ||
          parsedRating < 1 ||
          parsedRating > 5))
    ) {
      return res.status(400).json({
        success: false,
        message: "Please select a valid rating from 1 to 5.",
      });
    }

    const feedback = await FeedbackModel.create({
      userName: user.name,
      userEmail: user.email,
      userRole: user.role,
      category,
      message: feedbackMessage,
      rating: parsedRating,
      status: "New",
    });

    return res.status(201).json({
      success: true,
      message: "Feedback submitted successfully.",
      feedbackId: feedback._id,
    });

  } catch (error) {
    console.error("Feedback submission error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to submit feedback.",
    });
  }
});



 // Admin — View submitted feedback
app.post("/admin/feedback/list", async (req, res) => {
  try {
    const { adminEmail, adminPassword } = req.body;

    const admin = await UserModel.findOne({
      email: String(adminEmail || "").trim().toLowerCase(),
      role: "admin",
    });

    if (
      !admin ||
      !adminPassword ||
      !(await bcrypt.compare(adminPassword, admin.password))
    ) {
      return res.status(403).json({
        success: false,
        message: "Invalid administrator credentials.",
      });
    }

    const feedbacks = await FeedbackModel.find()
      .sort({ createdAt: -1 })
      .lean();

    return res.json({
      success: true,
      feedbacks,
    });
  } catch (error) {
    console.error("Load admin feedback error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to load feedback.",
    });
  }
});


 // Admin — Update feedback status and remarks
app.put("/admin/feedback/:feedbackId/status", async (req, res) => {
  try {
    const { feedbackId } = req.params;
    const {
      adminEmail,
      adminPassword,
      status,
      adminRemarks,
    } = req.body;

    if (!mongoose.isValidObjectId(feedbackId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid feedback ID.",
      });
    }

    if (!["New", "Under Review", "Resolved"].includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid feedback status.",
      });
    }

    const remarks = String(adminRemarks || "").trim();

    if (remarks.length > 1000) {
      return res.status(400).json({
        success: false,
        message: "Remarks cannot exceed 1000 characters.",
      });
    }

    const admin = await UserModel.findOne({
      email: String(adminEmail || "").trim().toLowerCase(),
      role: "admin",
    });

    if (
      !admin ||
      !adminPassword ||
      !(await bcrypt.compare(adminPassword, admin.password))
    ) {
      return res.status(403).json({
        success: false,
        message: "Invalid administrator credentials.",
      });
    }

    const feedback = await FeedbackModel.findByIdAndUpdate(
      feedbackId,
      {
        $set: {
          status,
          adminRemarks: remarks,
        },
      },
      {
        new: true,
        runValidators: true,
      }
    );

    if (!feedback) {
      return res.status(404).json({
        success: false,
        message: "Feedback not found.",
      });
    }

    return res.json({
      success: true,
      message: "Feedback updated successfully.",
      feedback,
    });
  } catch (error) {
    console.error("Update feedback status error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to update feedback.",
    });
  }
});



const conStr = "mongodb+srv://Sheikha:16S18247@cluster0.kru17mc.mongodb.net/MediMindDB"

mongoose
  .connect(conStr)
  .then(() => {
    console.log("Database Connected..");
   let checkingDoses = false;

const checkMissedDoses = async () => {
  if (checkingDoses) return;

  checkingDoses = true;

  try {
    const today = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Muscat",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());

    const patientEmails = await MedicationModel.distinct(
      "userEmail",
      { isActive: true }
    );

    const patients = await UserModel.find({
      role: "patient",
      email: { $in: patientEmails },
    });

    for (const patient of patients) {
      try {
        await generateTodayDosesForPatient(patient, today);
      } catch (error) {
        console.error("Automatic dose generation error:", error);
      }
    }

    await markOverdueDosesAsMissed();

  } catch (error) {
    console.error("Automatic dose check error:", error);
  } finally {
    checkingDoses = false;
  }
};

checkMissedDoses();

setInterval(checkMissedDoses, 30000);

    app.listen(3002, () => {
      console.log("Server Connected at port no 3002");
    });

  })
  .catch((error) => {
    console.log("Database Connection Error.." + error);
  });

