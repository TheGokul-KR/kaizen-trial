import { useEffect, useMemo, useState } from "react";
import { showTicketFeedback } from "../components/ticketFeedback";
import BrandLoader from "../components/BrandLoader";
import { useNavigate, useParams } from "react-router-dom";
import {
  saveHODDraft,
  loadHODDraft,
  deleteHODDraft,
} from "../hodDraftStorage";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import {
  ArrowLeft,
  Upload,
  Camera,
  Video,
  X,
  Send,
  Loader2,
  MapPin,
  UserRound,
  FileText,
  Check,
  ChevronDown,
  AlertCircle,
  ImagePlus,
  Paperclip,
} from "lucide-react";
import api from "../services/api";

// =======================================================
// TICKET OPTIONS
// =======================================================

const ISSUE_TYPES = [
  "Classroom",
  "Laboratory",
  "Department Facility",
  "Common Facility",
  "Office",
  "Toilet",
  "Workshop",
  "Equipment",
  "Other",
];

const FLOORS = [
  "Ground Floor",
  "First Floor",
  "Second Floor",
  "Third Floor",
  "Fourth Floor",
  "Other",
];

const CATEGORIES = [
  "Electrical",
  "Plumbing",
  "Civil",
  "IT",
  "Furniture",
  "Sanitation",
  "Safety",
  "Equipment",
  "Other",
];

const SOURCES = ["Tutor", "Faculty", "Student", "Staff", "Other"];

// Decorative icons shown inside the dropdown lists (display only).
const OPTION_ICONS = {
  Electrical: "⚡",
  Plumbing: "🚰",
  Civil: "🧱",
  IT: "💻",
  Furniture: "🪑",
  Sanitation: "🧹",
  Safety: "🦺",
  Equipment: "🛠️",
  Classroom: "🏫",
  Laboratory: "🔬",
  "Department Facility": "🏢",
  "Common Facility": "🚪",
  Office: "🗂️",
  Toilet: "🚻",
  Workshop: "⚙️",
  "Ground Floor": "G",
  "First Floor": "1",
  "Second Floor": "2",
  "Third Floor": "3",
  "Fourth Floor": "4",
  Tutor: "🧑‍🏫",
  Faculty: "👩‍🏫",
  Student: "🎓",
  Staff: "🧑‍💼",
  Other: "✨",
};

const PRIORITIES = [
  { value: "Low", dot: "#14b8a6", on: "bg-teal-500 shadow-teal-500/30", off: "text-teal-700 bg-teal-50" },
  { value: "Medium", dot: "#7c3aed", on: "bg-[#7438f0] shadow-violet-500/30", off: "text-violet-700 bg-violet-50" },
  { value: "High", dot: "#f97316", on: "bg-orange-500 shadow-orange-500/30", off: "text-orange-700 bg-orange-50" },
  { value: "Critical", dot: "#ef4444", on: "bg-red-500 shadow-red-500/30", off: "text-red-700 bg-red-50" },
];

// =======================================================
// MEDIA LIMITS
// =======================================================
//
// These values intentionally match Backend/middleware/upload.js
//
// Maximum:
// - 2 photos and 1 video per ticket
// - 4 MB per image
// - 10 MB per video
// - 18 MB total
// =======================================================

const MAX_IMAGES = 2;
const MAX_VIDEOS = 1;
const MAX_FILES = MAX_IMAGES + MAX_VIDEOS;

const MAX_IMAGE_SIZE = 4 * 1024 * 1024; // 4 MB per image
const MAX_VIDEO_SIZE = 10 * 1024 * 1024; // 10 MB per video

const MAX_TOTAL_UPLOAD_SIZE = 18 * 1024 * 1024; // 18 MB total

const ALLOWED_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "video/mp4",
  "video/quicktime",
  "video/webm",
];

// =======================================================
// STYLE CONSTANTS
// =======================================================

const CARD = "rounded-[24px] bg-white shadow-[0_10px_30px_-14px_rgba(70,40,160,0.22)]";

const INPUT =
  "w-full rounded-2xl bg-[#f3f1f9] px-4 py-3 text-sm font-medium text-[#1c1c3d] outline-none transition placeholder:text-[#a9a8bd] focus:bg-white focus:ring-2 focus:ring-[#7438f0]/40";

// =======================================================
// COMPONENT
// =======================================================

export default function HODCreateTicket() {
  const navigate = useNavigate();
  const { id } = useParams();
  const isEditMode = Boolean(id);
  const reduce = useReducedMotion();

  const department = sessionStorage.getItem("department") || "";

  const [form, setForm] = useState({
    title: "",
    complaintText: "",
    category: "",
    subCategory: "",
    priority: "Medium",
    reportSource: "Tutor",
    reportSourceName: "",
    reportSourceRemarks: "",
    issueType: "Classroom",
    floor: "",
    area: "",
    roomName: "",
    roomNumber: "",
    locationRemarks: "",
    className: "",
    studentProvided: false,
    studentName: "",
    registerNumber: "",
    studentClassName: "",
    studentRemarks: "",
  });

  const [files, setFiles] = useState([]);
  const [previews, setPreviews] = useState([]);
  const [draftPrompt, setDraftPrompt] = useState(false);
const [draftChecked, setDraftChecked] = useState(false);
const [draftData, setDraftData] = useState(null);
const [draftLoading, setDraftLoading] = useState(true);
const [draftSaving, setDraftSaving] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submissionStatus, setSubmissionStatus] = useState("");
  const [submissionKey, setSubmissionKey] = useState(() => crypto.randomUUID());
  const [loadingTicket, setLoadingTicket] = useState(isEditMode);
  const [error, setError] = useState("");

  const isClassroom = form.issueType === "Classroom";
  const userId = sessionStorage.getItem("userId") || "unknown-user";
  const draftId = `hod-create-${department.toLowerCase()}-${userId}`;
  // Load any saved draft before allowing autosave.
useEffect(() => {
  if (isEditMode) {
    setDraftLoading(false);
    setDraftChecked(true);
    return;
  }

  let cancelled = false;

  (async () => {
    try {
      const saved = await loadHODDraft(draftId);

      if (cancelled) return;

      if (saved?.form) {
        setDraftData(saved);
        setDraftPrompt(true);
      }
    } catch (error) {
      console.error("Unable to check saved HOD draft:", error);
    } finally {
      if (!cancelled) {
        setDraftLoading(false);
        setDraftChecked(true);
      }
    }
  })();

  return () => {
    cancelled = true;
  };
}, [draftId, isEditMode]);


 

 /* Lock this page to light mode and load the page font. Restored on unmount. */
  useEffect(() => {
    const root = document.documentElement;
    const prevScheme = root.style.colorScheme;
    const prevBg = root.style.backgroundColor;
    root.style.colorScheme = "light";
    root.style.backgroundColor = "#f3f1f9";

    let meta = document.querySelector('meta[name="color-scheme"]');
    const created = !meta;
    const prevContent = meta ? meta.getAttribute("content") : null;
    if (!meta) {
      meta = document.createElement("meta");
      meta.setAttribute("name", "color-scheme");
      document.head.appendChild(meta);
    }
    meta.setAttribute("content", "only light");

    const font = document.createElement("link");
    font.rel = "stylesheet";
    font.href =
      "https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700;800&display=swap";
    document.head.appendChild(font);

    return () => {
      root.style.colorScheme = prevScheme;
      root.style.backgroundColor = prevBg;
      if (created) meta.remove();
      else meta.setAttribute("content", prevContent || "light dark");
      font.remove();
    };
  }, []);

  // =====================================================
  // FILE PREVIEW URLS
  // =====================================================

  useEffect(() => {
    const urls = files.map((file) => URL.createObjectURL(file));
    setPreviews(urls);

    return () => {
      urls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [files]);

  // Automatically save HOD form fields and media to IndexedDB.
useEffect(() => {
  if (
    isEditMode ||
    !draftChecked ||
    draftLoading ||
    draftPrompt ||
    submitting
  ) {
    return;
  }

  let cancelled = false;

  const timer = window.setTimeout(async () => {
    try {
      setDraftSaving(true);

      await saveHODDraft(draftId, {
        form,
        files,
        submissionKey,
      });
    } catch (error) {
      console.error("Unable to save HOD draft:", error);
    } finally {
      if (!cancelled) setDraftSaving(false);
    }
  }, 700);

  return () => {
    cancelled = true;
    window.clearTimeout(timer);
  };
}, [
  draftId,
  form,
  files,
  isEditMode,
  draftChecked,
  draftLoading,
  draftPrompt,
  submitting,
  submissionKey,
]);

  // =====================================================
  // LOAD TICKET FOR EDITING
  // =====================================================

  useEffect(() => {
    if (!isEditMode) return;

    const loadTicket = async () => {
      try {
        const response = await api.get(`/complaints/${id}`);
        const ticket = response.data;

        if (!["Admin Review", "Returned to HOD"].includes(ticket.status)) {
          setError("This ticket can no longer be edited at its current status.");
          return;
        }

        setForm({
          title: ticket.title || "",
          complaintText: ticket.complaintText || "",
          category: ticket.category
            ? String(ticket.category)
                .replace(/[-_]/g, " ")
                .replace(/\b\w/g, (c) => c.toUpperCase())
            : "",
          subCategory: ticket.subCategory || "",
          priority: ticket.priority || "Medium",
          reportSource: ticket.reportSource || "Tutor",
          reportSourceName: ticket.reportSourceName || "",
          reportSourceRemarks: ticket.reportSourceRemarks || "",
          issueType: ticket.issueType || "Classroom",
          floor: ticket.location?.floor || ticket.floor || "",
          area: ticket.location?.area || ticket.area || "",
          roomName: ticket.location?.roomName || ticket.roomName || "",
          roomNumber: ticket.location?.roomNumber || ticket.roomNumber || "",
          locationRemarks:
            ticket.location?.locationRemarks || ticket.locationRemarks || "",
          className: ticket.classroom?.className || "",
          studentProvided: Boolean(ticket.studentDetails?.provided),
          studentName: ticket.studentDetails?.name || "",
          registerNumber: ticket.studentDetails?.registerNumber || "",
          studentClassName: ticket.studentDetails?.className || "",
          studentRemarks: ticket.studentDetails?.remarks || "",
        });
      } catch (err) {
        console.error("Failed to load ticket for editing:", err);

        setError(
          err.response?.data?.message || "Unable to load the ticket for editing."
        );
      } finally {
        setLoadingTicket(false);
      }
    };

    loadTicket();
  }, [id, isEditMode]);

  // =====================================================
  // FORM HELPERS
  // =====================================================

  const update = (field, value) => {
    setForm((current) => ({
      ...current,
      [field]: value,
    }));
  };

  // =====================================================
  // SELECTED FILE TOTAL
  // =====================================================

  const selectedFileSize = useMemo(
    () => files.reduce((sum, file) => sum + file.size, 0),
    [files]
  );

  const photoCount = files.filter((f) => f.type.startsWith("image/")).length;
  const videoCount = files.filter((f) => f.type.startsWith("video/")).length;

  // =====================================================
  // FILE SIZE FORMATTER
  // =====================================================

  const formatMB = (bytes) => {
    return (bytes / 1024 / 1024).toFixed(1);
  };

  // =====================================================
  // FILE HANDLING
  // =====================================================

  const handleFiles = (event) => {
    const selected = Array.from(event.target.files || []);

    // Allow the same file to be selected again later.
    event.target.value = "";

    if (!selected.length) return;

    setError("");

    const currentFiles = [...files];
    const validFiles = [...currentFiles];

    for (const file of selected) {
      if (!ALLOWED_MIME_TYPES.includes(file.type)) {
        setError(
          `"${file.name}" is unsupported. Use JPG, PNG, WEBP, MP4, MOV or WEBM.`
        );
        return;
      }

      const isVideo = file.type.startsWith("video/");
      const isImage = file.type.startsWith("image/");

      if (!isVideo && !isImage) {
        setError(`"${file.name}" is not a supported image or video.`);
        return;
      }

      const maximumSize = isVideo ? MAX_VIDEO_SIZE : MAX_IMAGE_SIZE;

      if (file.size > maximumSize) {
        setError(
          `"${file.name}" exceeds the ${isVideo ? "10 MB video" : "4 MB image"} limit.`
        );
        return;
      }

      const imageCount = validFiles.filter((f) => f.type.startsWith("image/")).length;

      const videoCountNow = validFiles.filter((f) => f.type.startsWith("video/")).length;

      if (isImage && imageCount >= MAX_IMAGES) {
        setError("You can attach a maximum of 2 photos.");
        return;
      }

      if (isVideo && videoCountNow >= MAX_VIDEOS) {
        setError("You can attach a maximum of 1 video.");
        return;
      }

      const currentTotal = validFiles.reduce((sum, f) => sum + f.size, 0);

      if (currentTotal + file.size > MAX_TOTAL_UPLOAD_SIZE) {
        setError("The total attachment size cannot exceed 18 MB.");
        return;
      }

      validFiles.push(file);
    }

    setFiles(validFiles);
  };

  // =====================================================
  // REMOVE FILE
  // =====================================================

  const removeFile = (index) => {
    setFiles((current) => current.filter((_, i) => i !== index));

    setError("");
  };

  // =====================================================
  // FORM VALIDATION
  // =====================================================

  const validate = () => {
    if (!form.title.trim()) {
      return "Ticket title is required.";
    }

    if (!form.complaintText.trim()) {
      return "Issue description is required.";
    }

    if (!form.category) {
      return "Select a category.";
    }

    if (!form.issueType) {
      return "Select the issue type.";
    }

    if (!form.floor) {
      return "Select the floor.";
    }

    if (!form.area.trim()) {
      return "Enter the exact area/location.";
    }

    if (
      isClassroom &&
      !form.className.trim() &&
      !form.roomName.trim() &&
      !form.roomNumber.trim()
    ) {
      return "For a classroom ticket, provide the classroom name or number.";
    }

    if (form.studentProvided && !form.studentName.trim()) {
      return "Enter the student name or disable student details.";
    }

    // ---------------------------------------------------
    // Final media safety validation
    // ---------------------------------------------------

    const imageCount = files.filter((file) => file.type.startsWith("image/")).length;

    const videoCountNow = files.filter((file) => file.type.startsWith("video/")).length;

    if (imageCount > MAX_IMAGES) {
      return "You can attach a maximum of 2 photos.";
    }

    if (videoCountNow > MAX_VIDEOS) {
      return "You can attach a maximum of 1 video.";
    }

    if (files.length > MAX_FILES) {
      return "You can attach a maximum of 3 files.";
    }

    if (selectedFileSize > MAX_TOTAL_UPLOAD_SIZE) {
      return "The total attachment size cannot exceed 18 MB.";
    }

    for (const file of files) {
      if (!ALLOWED_MIME_TYPES.includes(file.type)) {
        return `"${file.name}" is not a supported file type.`;
      }

      const isVideo = file.type.startsWith("video/");
      const maximumSize = isVideo ? MAX_VIDEO_SIZE : MAX_IMAGE_SIZE;

      if (file.size > maximumSize) {
        return `"${file.name}" exceeds the maximum allowed ${
          isVideo ? "video (10 MB)" : "image (4 MB)"
        } size.`;
      }
    }

    return "";
  };

  // =====================================================
  // SUBMIT
  // =====================================================

  const submit = async (event) => {
    event.preventDefault();
    if (submitting) return;
    setError("");

    const validationError = validate();

    if (validationError) {
      setError(validationError);
      return;
    }

    setSubmitting(true);
    setSubmissionStatus(isEditMode ? "Saving changes…" : files.length ? "Starting upload…" : "Sending complaint…");

    try {
      let response;
      let draftWrite;

      // =================================================
      // EDIT MODE
      // =================================================

      if (isEditMode) {
        const payload = {
          title: form.title.trim(),

          complaintText: form.complaintText.trim(),

          category: form.category.toLowerCase(),

          subCategory: form.subCategory.trim().toLowerCase(),

          priority: form.priority,

          reportSource: form.reportSource,

          reportSourceName: form.reportSourceName.trim(),

          reportSourceRemarks: form.reportSourceRemarks.trim(),

          studentDetails: {
            provided: form.studentProvided,

            name: form.studentProvided ? form.studentName.trim() : "",

            registerNumber: form.studentProvided ? form.registerNumber.trim() : "",

            className: form.studentProvided ? form.studentClassName.trim() : "",

            remarks: form.studentProvided ? form.studentRemarks.trim() : "",
          },

          issueType: form.issueType,

          location: {
            floor: form.floor,

            area: form.area.trim(),

            roomName: form.roomName.trim(),

            roomNumber: form.roomNumber.trim(),

            locationRemarks: form.locationRemarks.trim(),
          },

          classroom: isClassroom
            ? {
                className: (form.className || form.roomName || form.roomNumber).trim(),

                department: department.toLowerCase(),
              }
            : {},
        };

        response = await api.patch(`/complaints/${id}/edit`, payload);
      }

      // =================================================
      // CREATE MODE
      // =================================================

      else {
        const payload = {
          title: form.title.trim(),
          complaintText: form.complaintText.trim(),
          category: form.category.toLowerCase(),
          subCategory: form.subCategory.trim().toLowerCase(),
          priority: form.priority,
          department: department.toLowerCase(),
          reportSource: form.reportSource,
          reportSourceName: form.reportSourceName.trim(),
          reportSourceRemarks: form.reportSourceRemarks.trim(),
          issueType: form.issueType,
          location: {
            floor: form.floor,
            area: form.area.trim(),
            roomName: form.roomName.trim(),
            roomNumber: form.roomNumber.trim(),
            locationRemarks: form.locationRemarks.trim(),
          },
          classroom: isClassroom ? {
            className: form.className.trim() || form.roomName.trim() || form.roomNumber.trim(),
            department: department.toLowerCase(),
          } : {},
          studentDetails: {
            provided: form.studentProvided,
            name: form.studentProvided ? form.studentName.trim() : "",
            registerNumber: form.studentProvided ? form.registerNumber.trim() : "",
            className: form.studentProvided ? form.studentClassName.trim() : "",
            remarks: form.studentProvided ? form.studentRemarks.trim() : "",
          },
        };
        let data = payload;
        if (files.length > 0) {
          data = new FormData();
          for (const [field, value] of Object.entries(payload)) {
            data.append(field, typeof value === "object" ? JSON.stringify(value) : value);
          }
          files.forEach(file => data.append("images", file));
        }

        // Persist the same reference if the app closes while a request is in flight.
        draftWrite = saveHODDraft(draftId, { form, files, submissionKey }).catch(error => {
          console.warn("Unable to save the complaint draft before submitting:", error);
        });

        const upload = new AbortController();
        let timer;
        const waitForProgress = (milliseconds) => {
          window.clearTimeout(timer);
          timer = window.setTimeout(() => upload.abort(), milliseconds);
        };
        const config = {
          headers: { "X-Kaizen-Submission": submissionKey },
          timeout: files.length ? 120_000 : 35_000,
          signal: upload.signal,
          onUploadProgress: files.length ? ({ loaded, total, progress }) => {
            const complete = total > 0 && loaded >= total;
            setSubmissionStatus(complete ? "Saving attachments…" : progress == null
              ? "Uploading attachments…"
              : `Uploading attachments… ${Math.min(99, Math.floor(progress * 100))}%`);
            waitForProgress(complete ? 38_000 : 25_000);
          } : undefined,
        };
        try {
          if (files.length) waitForProgress(25_000);
          response = await api.post("/complaints", data, config);
        } catch (error) {
          const status = error.response?.status;
          const interrupted = !error.response || [500, 502, 503, 504].includes(status);
          if (!interrupted) throw error;
          setSubmissionStatus("Checking whether it was saved…");
          window.clearTimeout(timer);
          const saved = await api.get(`/complaints/submissions/${submissionKey}`, { timeout: 6000 }).catch(() => null);
          if (saved?.data?.ticket?._id) response = saved;
          else if (!files.length && (error.code === "ERR_NETWORK" || [502, 504].includes(status))) {
            response = await api.post("/complaints", data, config);
          } else throw error;
        } finally {
          window.clearTimeout(timer);
        }
      }

      // =================================================
      // SUCCESS
      // =================================================

      const ticket = response.data?.ticket || response.data;

      if (!ticket?._id) {
        throw new Error("Ticket was created, but the server did not return its ID.");
      }
      if (!isEditMode) {
        void draftWrite.then(() => deleteHODDraft(draftId)).catch(error => {
          console.warn("Unable to clear submitted HOD draft:", error);
        });
      }
      showTicketFeedback(isEditMode ? "edited" : "reported");
      navigate(`/hod/tickets/${ticket._id}`, {
        replace: true,
      });
    } catch (err) {
      console.error("Ticket creation failed:", err);

      const status = err.response?.status;
      setError(
        (status === 429 ? "KAIZEN is temporarily limiting requests. Wait a moment before trying again." : err.response?.data?.message) ||
        (isEditMode
          ? "Couldn’t confirm the update. Check the ticket before trying again."
          : files.length
            ? "Couldn’t finish sending the attachments. Your form is still here. Try a stronger connection or choose a shorter video."
            : "Couldn’t confirm that your complaint was saved. Your form is still here. Try submitting again.")
      );
    } finally {
      setSubmitting(false);
    }
  };

  const pageStyle = {
    colorScheme: "light",
    color: "#1c1c3d",
    fontFamily: "'DM Sans', ui-sans-serif, system-ui, sans-serif",
  };

  // =====================================================
  // LOADING STATE
  // =====================================================

  if (loadingTicket) {
    return (
      <div
        className="flex min-h-dvh items-center justify-center bg-[#f3f1f9]"
        style={pageStyle}
      >
        <div className="flex flex-col items-center gap-3">
          <Loader2 size={30} className="animate-spin text-[#7438f0]" />

          <p className="text-sm text-[#8b8aa5]">Loading ticket...</p>
        </div>
      </div>
    );
  }

  // =====================================================
  // REQUIRED-FIELD PROGRESS (display only)
  // =====================================================

  const requiredChecks = [
    Boolean(form.title.trim()),
    Boolean(form.complaintText.trim()),
    Boolean(form.category),
    Boolean(form.floor),
    Boolean(form.area.trim()),
  ];

  if (isClassroom) {
    requiredChecks.push(
      Boolean(form.className.trim() || form.roomName.trim() || form.roomNumber.trim())
    );
  }

  if (form.studentProvided) {
    requiredChecks.push(Boolean(form.studentName.trim()));
  }

  const doneCount = requiredChecks.filter(Boolean).length;
  const progress = Math.round((doneCount / requiredChecks.length) * 100);

  // =====================================================
  // UI
  // =====================================================

  return (
    <div className="min-h-dvh bg-[#f3f1f9] text-[#1c1c3d] antialiased" style={pageStyle}>
      {draftPrompt && draftData && (
  <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4">
    <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl">
      <h2 className="text-lg font-bold text-[#1c1c3d]">
        Resume previous draft?
      </h2>

      <p className="mt-2 text-sm text-gray-600">
        An unfinished ticket was saved on this device.
        Would you like to continue it or start a new ticket?
      </p>

      <div className="mt-5 flex gap-3">
        <button
          type="button"
          onClick={async () => {
            try {
              await deleteHODDraft(draftId);
              setSubmissionKey(crypto.randomUUID());
              setDraftData(null);
              setDraftPrompt(false);
              setDraftChecked(true);
            } catch (error) {
              console.error("Unable to clear previous draft:", error);
              setError("Unable to clear the previous draft.");
            }
          }}
          className="flex-1 rounded-xl border border-gray-200 px-3 py-3 text-sm font-semibold"
        >
          Start Fresh
        </button>

        <button
          type="button"
          onClick={() => {
            setForm(draftData.form);
            if (draftData.submissionKey) setSubmissionKey(draftData.submissionKey);
            setFiles(draftData.files || []);
            setDraftPrompt(false);
            setDraftChecked(true);
          }}
          className="flex-1 rounded-xl bg-[#7438f0] px-3 py-3 text-sm font-semibold text-white"
        >
          Resume Draft
        </button>
      </div>
    </div>
  </div>
)}
      {/* ================= HEADER ================= */}

      <header className="relative overflow-hidden bg-[#7438f0] pb-14 pt-[calc(1rem+env(safe-area-inset-top))] text-white">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0">
          <div className="absolute -right-10 top-2 h-36 w-36 rounded-full bg-[#5b21d6]/60" />
          <div className="absolute right-10 top-16 h-24 w-12 rotate-[18deg] rounded-full bg-cyan-400/50" />
          <div className="absolute right-24 top-8 h-20 w-8 -rotate-[12deg] rounded-full bg-indigo-300/40" />
          <div className="absolute -left-10 bottom-0 h-28 w-28 rounded-full bg-fuchsia-400/20" />
        </div>

        <div className="relative mx-auto w-full max-w-md px-4 sm:max-w-3xl">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => navigate("/hod")}
              aria-label="Back to dashboard"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/20 backdrop-blur active:scale-95"
            >
              <ArrowLeft size={18} />
            </button>

            <div className="min-w-0 flex-1 leading-tight">
              <p className="text-[11px] font-medium text-white/70">IIET</p>

              <h1 className="truncate text-lg font-extrabold">
                {isEditMode ? "Edit & Resubmit Ticket" : "Create Official Ticket"}
              </h1>
            </div>

            {department && (
              <span className="shrink-0 rounded-full bg-white/15 px-3 py-1.5 text-[11px] font-bold backdrop-blur">
                {department.toUpperCase()}
              </span>
            )}
          </div>

          <div className="mt-4">
            <div className="mb-1.5 flex items-center justify-between text-[11px] font-semibold text-white/80">
              <span>
                {doneCount} of {requiredChecks.length} required fields
              </span>
              <span className="tabular-nums">{progress}%</span>
            </div>

            <div className="h-2 overflow-hidden rounded-full bg-white/20">
              <motion.div
                className="h-full rounded-full bg-gradient-to-r from-cyan-300 to-white"
                animate={{ width: `${progress}%` }}
                transition={{ duration: reduce ? 0 : 0.5, ease: "easeOut" }}
              />
            </div>
          </div>
        </div>
      </header>

      <main className="relative mx-auto -mt-8 w-full max-w-md px-4 pb-[calc(8rem+env(safe-area-inset-bottom))] sm:max-w-3xl">
        <form id="ticket-form" onSubmit={submit} className="space-y-3">
          {/* =================================================
              ISSUE
          ================================================= */}

          <Section title="Issue" icon={FileText} chip="bg-violet-100 text-violet-600">
            <Field label="Title *" counter={`${form.title.length}/200`}>
              <input
                value={form.title}
                onChange={(e) => update("title", e.target.value)}
                maxLength={200}
                placeholder="Example: Classroom ceiling fan not working"
                className={INPUT}
              />
            </Field>

            <Field label="Description *" counter={`${form.complaintText.length}/5000`}>
              <textarea
                value={form.complaintText}
                onChange={(e) => update("complaintText", e.target.value)}
                maxLength={5000}
                rows={6}
                placeholder="Describe the issue clearly, including what is affected and any relevant details."
                className={`${INPUT} resize-y`}
              />
            </Field>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <PickerField
                label="Category *"
                value={form.category}
                onChange={(v) => update("category", v)}
                options={CATEGORIES}
                placeholder="Select category"
              />

              <Field label="Subcategory">
                <input
                  value={form.subCategory}
                  onChange={(e) => update("subCategory", e.target.value)}
                  placeholder="Optional"
                  className={INPUT}
                />
              </Field>
            </div>

            {/* PRIORITY */}

            <FieldShell label="Priority">
              <div className="grid grid-cols-4 gap-2">
                {PRIORITIES.map((p) => {
                  const active = form.priority === p.value;

                  return (
                    <motion.button
                      key={p.value}
                      type="button"
                      whileTap={{ scale: 0.94 }}
                      onClick={() => update("priority", p.value)}
                      className={`flex h-11 items-center justify-center gap-1.5 rounded-2xl text-xs font-bold transition-colors ${
                        active ? `${p.on} text-white shadow-lg` : p.off
                      }`}
                    >
                      <span
                        className="h-1.5 w-1.5 rounded-full"
                        style={{ backgroundColor: active ? "#fff" : p.dot }}
                      />
                      {p.value}
                    </motion.button>
                  );
                })}
              </div>
            </FieldShell>
          </Section>

          {/* =================================================
              LOCATION
          ================================================= */}

          <Section title="Location" icon={MapPin} chip="bg-sky-100 text-sky-600">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <PickerField
                label="Issue Type *"
                value={form.issueType}
                onChange={(v) => update("issueType", v)}
                options={ISSUE_TYPES}
              />

              <PickerField
                label="Floor *"
                value={form.floor}
                onChange={(v) => update("floor", v)}
                options={FLOORS}
                placeholder="Select floor"
              />
            </div>

            <Field label="Exact Area / Location *">
              <input
                value={form.area}
                onChange={(e) => update("area", e.target.value)}
                placeholder="Example: CSE Department corridor near Lab 2"
                className={INPUT}
              />
            </Field>

            {isClassroom && (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field label="Classroom Name">
                  <input
                    value={form.className}
                    onChange={(e) => update("className", e.target.value)}
                    placeholder="Example: CSE Classroom 101"
                    className={INPUT}
                  />
                </Field>

                <Field label="Room Number">
                  <input
                    value={form.roomNumber}
                    onChange={(e) => update("roomNumber", e.target.value)}
                    placeholder="Example: 101"
                    className={INPUT}
                  />
                </Field>
              </div>
            )}

            {!isClassroom && (
              <Field label="Room / Facility Name">
                <input
                  value={form.roomName}
                  onChange={(e) => update("roomName", e.target.value)}
                  placeholder="Optional"
                  className={INPUT}
                />
              </Field>
            )}

            <Field label="Location Remarks">
              <textarea
                value={form.locationRemarks}
                onChange={(e) => update("locationRemarks", e.target.value)}
                rows={3}
                placeholder="Optional location guidance..."
                className={INPUT}
              />
            </Field>
          </Section>

          {/* =================================================
              REPORT CONTEXT
          ================================================= */}

          <Section title="Report Context" icon={UserRound} chip="bg-fuchsia-100 text-fuchsia-600">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <PickerField
                label="Issue Reported By *"
                value={form.reportSource}
                onChange={(v) => update("reportSource", v)}
                options={SOURCES}
              />

              <Field label="Source Name">
                <input
                  value={form.reportSourceName}
                  onChange={(e) => update("reportSourceName", e.target.value)}
                  placeholder="Optional"
                  className={INPUT}
                />
              </Field>
            </div>

            <Field label="Source Remarks">
              <textarea
                value={form.reportSourceRemarks}
                onChange={(e) => update("reportSourceRemarks", e.target.value)}
                rows={3}
                placeholder="Optional context..."
                className={INPUT}
              />
            </Field>

            {/* STUDENT TOGGLE */}

            <button
              type="button"
              role="switch"
              aria-checked={form.studentProvided}
              onClick={() => update("studentProvided", !form.studentProvided)}
              className={`flex w-full items-center gap-3 rounded-2xl p-3.5 text-left transition-colors ${
                form.studentProvided ? "bg-[#efe8ff]" : "bg-[#f3f1f9]"
              }`}
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-lg shadow-sm">
                🎓
              </span>

              <span className="min-w-0 flex-1">
                <span className="block text-sm font-bold">
                  Include student details for this ticket
                </span>
                <span className="block text-[11px] text-[#8b8aa5]">
                  Add the student's name, register number and class
                </span>
              </span>

              <span
                className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${
                  form.studentProvided ? "bg-[#7438f0]" : "bg-[#d8d3e8]"
                }`}
              >
                <motion.span
                  className="absolute top-0.5 h-6 w-6 rounded-full bg-white shadow"
                  animate={{ left: form.studentProvided ? 22 : 2 }}
                  transition={{ type: "spring", stiffness: 500, damping: 32 }}
                />
              </span>
            </button>

            <AnimatePresence initial={false}>
              {form.studentProvided && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className="overflow-hidden"
                >
                  <div className="grid grid-cols-1 gap-4 pt-1 sm:grid-cols-2">
                    <Field label="Student Name *">
                      <input
                        value={form.studentName}
                        onChange={(e) => update("studentName", e.target.value)}
                        className={INPUT}
                      />
                    </Field>

                    <Field label="Register Number">
                      <input
                        value={form.registerNumber}
                        onChange={(e) => update("registerNumber", e.target.value)}
                        className={INPUT}
                      />
                    </Field>

                    <Field label="Class">
                      <input
                        value={form.studentClassName}
                        onChange={(e) => update("studentClassName", e.target.value)}
                        className={INPUT}
                      />
                    </Field>

                    <Field label="Student Remarks">
                      <input
                        value={form.studentRemarks}
                        onChange={(e) => update("studentRemarks", e.target.value)}
                        className={INPUT}
                      />
                    </Field>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </Section>

          {/* =================================================
              EVIDENCE
          ================================================= */}

          <Section title="Evidence" icon={Paperclip} chip="bg-emerald-100 text-emerald-600">

            {!isEditMode && (
  <p className="text-[11px] text-[#8b8aa5]" role="status">
    {draftSaving ? "Saving draft…" : "Draft recovery enabled"}
  </p>
)}

            <p className="-mt-2 text-xs text-[#8b8aa5]">
              Up to 2 photos (4 MB each) and 1 video (10 MB) · 18 MB total
            </p>

            <div className="grid grid-cols-3 gap-2.5">
              {/* Select existing photos or videos */}
              <label className="flex cursor-pointer flex-col items-center gap-2 rounded-2xl bg-[#eef0ff] px-2 py-4 text-center text-[#4f46e5] transition active:scale-95">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white shadow-sm">
                  <Upload size={18} />
                </span>
                <span className="text-xs font-bold">Add files</span>
                <input
                  type="file"
                  hidden
                  multiple
                  accept="image/jpeg,image/png,image/webp,video/mp4,video/quicktime,video/webm"
                  onChange={handleFiles}
                />
              </label>

              {/* Capture a photo using the device camera */}
              <label className="flex cursor-pointer flex-col items-center gap-2 rounded-2xl bg-[#e8f8f1] px-2 py-4 text-center text-emerald-600 transition active:scale-95">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white shadow-sm">
                  <Camera size={18} />
                </span>
                <span className="text-xs font-bold">Take Photo</span>
                <input
                  type="file"
                  hidden
                  accept="image/*"
                  capture="environment"
                  onChange={handleFiles}
                />
              </label>

              {/* Record a video using the device camera */}
              <label className="flex cursor-pointer flex-col items-center gap-2 rounded-2xl bg-[#fdeaf6] px-2 py-4 text-center text-fuchsia-600 transition active:scale-95">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white shadow-sm">
                  <Video size={18} />
                </span>
                <span className="text-xs font-bold">Record Video</span>
                <input
                  type="file"
                  hidden
                  accept="video/*"
                  capture="environment"
                  onChange={handleFiles}
                />
              </label>
            </div>

            {files.length === 0 ? (
              <div className="flex flex-col items-center rounded-2xl border-2 border-dashed border-[#ddd6f0] px-4 py-6 text-center">
                <ImagePlus size={26} className="text-[#cfc7e8]" />
                <p className="mt-2 text-xs font-semibold text-[#8b8aa5]">
                  No evidence attached yet
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="grid grid-cols-3 gap-2.5">
                  <AnimatePresence initial={false}>
                    {files.map((file, index) => {
                      const isVideo = file.type.startsWith("video/");

                      return (
                        <motion.div
                          key={`${file.name}-${index}`}
                          layout
                          initial={reduce ? false : { opacity: 0, scale: 0.85 }}
                          animate={{ opacity: 1, scale: 1 }}
                          exit={{ opacity: 0, scale: 0.85 }}
                          className="relative aspect-square overflow-hidden rounded-2xl bg-[#f3f1f9]"
                        >
                          {previews[index] &&
                            (isVideo ? (
                              <video
                                src={previews[index]}
                                muted
                                preload="metadata"
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <img
                                src={previews[index]}
                                alt={file.name}
                                className="h-full w-full object-cover"
                              />
                            ))}

                          {isVideo && (
                            <span className="absolute left-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-black/50 text-white">
                              <Video size={12} />
                            </span>
                          )}

                          <button
                            type="button"
                            onClick={() => removeFile(index)}
                            aria-label={`Remove ${file.name}`}
                            className="absolute right-1.5 top-1.5 flex h-7 w-7 items-center justify-center rounded-full bg-white/95 text-red-600 shadow active:scale-90"
                          >
                            <X size={14} />
                          </button>

                          <span className="absolute inset-x-0 bottom-0 truncate bg-gradient-to-t from-black/60 to-transparent px-2 pb-1.5 pt-4 text-[10px] font-semibold text-white">
                            {formatMB(file.size)} MB
                          </span>
                        </motion.div>
                      );
                    })}
                  </AnimatePresence>
                </div>

                <div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-[#efeaf9]">
                    <motion.div
                      className={`h-full rounded-full ${
                        selectedFileSize > MAX_TOTAL_UPLOAD_SIZE * 0.85
                          ? "bg-orange-500"
                          : "bg-gradient-to-r from-[#7438f0] to-[#a77bff]"
                      }`}
                      animate={{
                        width: `${Math.min(
                          (selectedFileSize / MAX_TOTAL_UPLOAD_SIZE) * 100,
                          100
                        )}%`,
                      }}
                    />
                  </div>

                  <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#8b8aa5]">
                    <span className="font-semibold">
                      {files.length}/{MAX_FILES} files
                    </span>
                    <span>
                      Photos {photoCount}/{MAX_IMAGES}
                    </span>
                    <span>
                      Video {videoCount}/{MAX_VIDEOS}
                    </span>
                    <span className="ml-auto font-semibold tabular-nums">
                      {formatMB(selectedFileSize)} MB / 18 MB
                    </span>
                  </div>
                </div>
              </div>
            )}
          </Section>
        </form>
      </main>

      {/* ================= ERROR TOAST ================= */}

      <AnimatePresence>
        {error && (
          <motion.div
            role="alert"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            className="fixed inset-x-3 bottom-[calc(5.75rem+env(safe-area-inset-bottom))] z-40 mx-auto flex max-w-md items-start gap-2.5 rounded-2xl bg-red-600 p-3.5 text-white shadow-xl shadow-red-500/30 sm:max-w-3xl"
          >
            <AlertCircle size={18} className="mt-0.5 shrink-0" />

            <p className="flex-1 text-sm font-semibold leading-5">{error}</p>

            <button
              type="button"
              onClick={() => setError("")}
              aria-label="Dismiss error"
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white/20"
            >
              <X size={13} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ================= ACTION BAR ================= */}

      <div className="fixed inset-x-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-30 mx-auto max-w-md sm:max-w-3xl">
        <div className="flex items-center gap-2.5 rounded-[28px] bg-white p-2.5 shadow-[0_12px_36px_-10px_rgba(60,30,150,0.35)]">
          <button
            type="button"
            onClick={() => navigate("/hod")}
            className="h-12 shrink-0 rounded-full bg-[#f3f1f9] px-5 text-sm font-bold text-[#6b6a88] active:scale-95"
          >
            Cancel
          </button>

          <button
            type="submit"
            form="ticket-form"
            disabled={submitting || loadingTicket}
            className="inline-flex h-12 min-w-0 flex-1 items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#7438f0] to-[#9b6bff] px-4 text-sm font-bold text-white shadow-lg shadow-violet-500/35 active:scale-[0.98] disabled:opacity-50"
          >
            {submitting ? (
              <BrandLoader compact />
            ) : (
              <Send size={16} />
            )}

            <span className="truncate" aria-live="polite">
              {submitting ? submissionStatus : isEditMode ? "Resubmit to Administration" : "Submit to Administration"}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}

// =======================================================
// SECTION
// =======================================================

function Section({ title, icon: Icon, chip, children }) {
  return (
    <section className={`${CARD} space-y-4 p-4 sm:p-5`}>
      <div className="flex items-center gap-2.5">
        <div className={`flex h-9 w-9 items-center justify-center rounded-xl ${chip}`}>
          <Icon size={17} />
        </div>

        <h2 className="text-[15px] font-bold">{title}</h2>
      </div>

      {children}
    </section>
  );
}

// =======================================================
// LABEL
// =======================================================

function LabelText({ label, counter }) {
  const required = label.trim().endsWith("*");
  const text = required ? label.trim().slice(0, -1).trim() : label;

  return (
    <span className="mb-1.5 flex items-center justify-between text-xs font-bold text-[#6b6a88]">
      <span>
        {text}
        {required && <span className="ml-0.5 text-red-500">*</span>}
      </span>

      {counter && <span className="font-medium tabular-nums text-[#a9a8bd]">{counter}</span>}
    </span>
  );
}

// =======================================================
// FIELD (text inputs)
// =======================================================

function Field({ label, counter, children }) {
  return (
    <label className="block">
      <LabelText label={label} counter={counter} />

      {children}
    </label>
  );
}

// =======================================================
// FIELD SHELL (non-label wrapper for custom controls)
// =======================================================

function FieldShell({ label, children }) {
  return (
    <div className="block">
      <LabelText label={label} />

      {children}
    </div>
  );
}

// =======================================================
// PICKER FIELD (custom attractive dropdown)
// =======================================================

function PickerField({ label, value, onChange, options, placeholder }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return undefined;

    const onKey = (event) => {
      if (event.key === "Escape") setOpen(false);
    };

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const title = label.trim().replace(/\*$/, "").trim();

  return (
    <FieldShell label={label}>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={`flex h-[46px] w-full items-center gap-2.5 rounded-2xl px-3.5 text-left text-sm font-medium transition ${
          open ? "bg-white ring-2 ring-[#7438f0]/40" : "bg-[#f3f1f9]"
        }`}
      >
        {value ? (
          <>
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white text-[13px] font-bold text-[#7438f0] shadow-sm">
              {OPTION_ICONS[value] || value.charAt(0)}
            </span>
            <span className="min-w-0 flex-1 truncate font-semibold">{value}</span>
          </>
        ) : (
          <span className="min-w-0 flex-1 truncate text-[#a9a8bd]">
            {placeholder || "Select"}
          </span>
        )}

        <ChevronDown
          size={16}
          className={`shrink-0 text-[#8b8aa5] transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>

      <AnimatePresence>
        {open && (
          <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setOpen(false)}
              className="absolute inset-0 bg-[#12102b]/55 backdrop-blur-sm"
            />

            <motion.div
              role="listbox"
              aria-label={title}
              initial={{ opacity: 0, y: 60 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 60 }}
              transition={{ type: "spring", stiffness: 380, damping: 36 }}
              className="relative flex max-h-[80dvh] w-full max-w-md flex-col rounded-t-[28px] bg-white shadow-2xl sm:rounded-[28px]"
            >
              <div className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-[#e3dff0] sm:hidden" />

              <div className="flex items-center justify-between px-5 pb-2 pt-3">
                <div>
                  <p className="text-[11px] font-semibold text-[#8b8aa5]">Select</p>
                  <h3 className="text-base font-bold">{title}</h3>
                </div>

                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close"
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-[#f3f1f9] text-[#6b6a88] active:scale-90"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="space-y-1.5 overflow-y-auto px-3 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-1">
                {options.map((option, index) => {
                  const selected = option === value;

                  return (
                    <motion.button
                      key={option}
                      type="button"
                      role="option"
                      aria-selected={selected}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: index * 0.025 }}
                      whileTap={{ scale: 0.98 }}
                      onClick={() => {
                        onChange(option);
                        setOpen(false);
                      }}
                      className={`flex w-full items-center gap-3 rounded-2xl px-3 py-3 text-left transition-colors ${
                        selected ? "bg-[#efe8ff]" : "hover:bg-[#f7f5fd]"
                      }`}
                    >
                      <span
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-base font-bold ${
                          selected
                            ? "bg-[#7438f0] text-white shadow-lg shadow-violet-500/30"
                            : "bg-[#f3f1f9] text-[#7438f0]"
                        }`}
                      >
                        {OPTION_ICONS[option] || option.charAt(0)}
                      </span>

                      <span
                        className={`min-w-0 flex-1 truncate text-sm ${
                          selected ? "font-bold text-[#4a1fb8]" : "font-semibold"
                        }`}
                      >
                        {option}
                      </span>

                      <span
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full transition-colors ${
                          selected ? "bg-[#7438f0] text-white" : "border-2 border-[#e3dff0]"
                        }`}
                      >
                        {selected && <Check size={13} strokeWidth={3} />}
                      </span>
                    </motion.button>
                  );
                })}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </FieldShell>
  );
}
