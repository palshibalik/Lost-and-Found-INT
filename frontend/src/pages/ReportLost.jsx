
import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  AlertCircle,
  CalendarDays,
  Camera,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock3,
  FileText,
  Image as ImageIcon,
  Info,
  MapPin,
  PackageSearch,
  Palette,
  ShieldCheck,
  Sparkles,
  Tag,
  Trash2,
  Upload,
  User,
  X,
} from "lucide-react";

function ReportLost() {
  const navigate = useNavigate();
  const fileInputRef = useRef(null);

  const today = new Date().toISOString().split("T")[0];

  const [formData, setFormData] = useState({
    itemName: "",
    category: "",
    brand: "",
    color: "",
    lostDate: "",
    lostTime: "",
    location: "",
    description: "",
    identifyingDetails: "",
  });

  const [photo, setPhoto] = useState(null);
  const [photoPreview, setPhotoPreview] = useState("");
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [similarReports, setSimilarReports] = useState([]);

  const categories = [
    "ID Card",
    "Laptop",
    "Mobile Phone",
    "Documents",
    "Wallet",
    "Bag",
    "Bottle",
    "Keys",
    "Books",
    "Electronics",
    "Clothing",
    "Jewelry",
    "Accessories",
    "Other",
  ];

  const colors = [
    "Black",
    "White",
    "Blue",
    "Red",
    "Green",
    "Yellow",
    "Grey",
    "Brown",
    "Silver",
    "Gold",
    "Multi-color",
    "Other",
  ];

  // =========================================================
  // CURRENT USER
  // =========================================================

  const currentUser = useMemo(() => {
    const email = localStorage.getItem("campusFindUserEmail");

    if (!email) {
      return null;
    }

    try {
      const users = JSON.parse(
        localStorage.getItem("campusFindUsers") || "[]"
      );

      return (
        users.find(
          (user) =>
            user.email?.toLowerCase() === email.toLowerCase()
        ) || null
      );
    } catch {
      return null;
    }
  }, []);

  const userName =
    currentUser?.name ||
    localStorage.getItem("campusFindUserName") ||
    "Campus User";

  const userEmail =
    currentUser?.email ||
    localStorage.getItem("campusFindUserEmail") ||
    "";

  // =========================================================
  // FORM COMPLETION
  // =========================================================

  const completionFields = [
    formData.itemName,
    formData.category,
    formData.lostDate,
    formData.lostTime,
    formData.location,
    formData.description,
    formData.identifyingDetails,
    photo,
  ];

  const completedFields = completionFields.filter(Boolean).length;

  const progress = Math.round(
    (completedFields / completionFields.length) * 100
  );

  // =========================================================
  // INPUT HANDLER
  // =========================================================

  const handleChange = (e) => {
    const { name, value } = e.target;

    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));

    setError("");

    setFieldErrors((prev) => ({
      ...prev,
      [name]: "",
    }));

    // Find possible similar reports while entering item details
    if (name === "itemName" || name === "category") {
      findSimilarReports({
        ...formData,
        [name]: value,
      });
    }
  };

  // =========================================================
  // PHOTO HANDLER
  // =========================================================

  const handlePhotoChange = (e) => {
    const file = e.target.files?.[0];

    if (!file) {
      return;
    }

    setError("");

    if (!file.type.startsWith("image/")) {
      setError("Please upload a valid image file.");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError("Photo size must be less than 5MB.");
      return;
    }

    setPhoto(file);

    const previewUrl = URL.createObjectURL(file);
    setPhotoPreview(previewUrl);

    setFieldErrors((prev) => ({
      ...prev,
      photo: "",
    }));
  };

  const removePhoto = () => {
    if (photoPreview) {
      URL.revokeObjectURL(photoPreview);
    }

    setPhoto(null);
    setPhotoPreview("");

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  // =========================================================
  // CLEANUP IMAGE PREVIEW
  // =========================================================

  useEffect(() => {
    return () => {
      if (photoPreview) {
        URL.revokeObjectURL(photoPreview);
      }
    };
  }, [photoPreview]);

  // =========================================================
  // SIMILAR REPORT DETECTION
  // =========================================================

  const findSimilarReports = (data = formData) => {
    try {
      const reports = JSON.parse(
        localStorage.getItem("campusFindLostReports") || "[]"
      );

      if (!data.itemName && !data.category) {
        setSimilarReports([]);
        return;
      }

      const itemName = data.itemName?.toLowerCase().trim() || "";

      const matches = reports
        .filter((report) => {
          const sameCategory =
            data.category &&
            report.category?.toLowerCase() ===
              data.category.toLowerCase();

          const similarName =
            itemName &&
            report.itemName
              ?.toLowerCase()
              .includes(itemName);

          return sameCategory || similarName;
        })
        .slice(0, 3);

      setSimilarReports(matches);
    } catch {
      setSimilarReports([]);
    }
  };

  // =========================================================
  // VALIDATION
  // =========================================================

  const validateForm = () => {
    const errors = {};

    if (!formData.itemName.trim()) {
      errors.itemName = "Item name is required.";
    } else if (formData.itemName.trim().length < 2) {
      errors.itemName = "Item name must contain at least 2 characters.";
    }

    if (!formData.category) {
      errors.category = "Please select a category.";
    }

    if (!formData.lostDate) {
      errors.lostDate = "Please select the lost date.";
    }

    if (formData.lostDate && formData.lostDate > today) {
      errors.lostDate = "Lost date cannot be in the future.";
    }

    if (!formData.lostTime) {
      errors.lostTime = "Please select the approximate time.";
    }

    if (!formData.location.trim()) {
      errors.location = "Last seen location is required.";
    } else if (formData.location.trim().length < 3) {
      errors.location = "Please provide a more specific location.";
    }

    if (!formData.description.trim()) {
      errors.description = "Please describe the lost item.";
    } else if (formData.description.trim().length < 15) {
      errors.description =
        "Description should contain at least 15 characters.";
    }

    if (formData.identifyingDetails.trim().length > 0) {
      if (formData.identifyingDetails.trim().length < 5) {
        errors.identifyingDetails =
          "Please provide more useful identifying details.";
      }
    }

    setFieldErrors(errors);

    return Object.keys(errors).length === 0;
  };

  // =========================================================
  // IMAGE TO DATA URL
  // =========================================================

  const convertImageToDataUrl = (file) => {
    return new Promise((resolve, reject) => {
      if (!file) {
        resolve(null);
        return;
      }

      const reader = new FileReader();

      reader.onload = () => resolve(reader.result);
      reader.onerror = () =>
        reject(new Error("Unable to process image."));

      reader.readAsDataURL(file);
    });
  };

  // =========================================================
  // SUBMIT
  // =========================================================

  const handleSubmit = async (e) => {
    e.preventDefault();

    setError("");
    setSuccess(false);

    const isValid = validateForm();

    if (!isValid) {
      setError("Please fix the highlighted fields before submitting.");
      window.scrollTo({
        top: 0,
        behavior: "smooth",
      });
      return;
    }

    setIsSubmitting(true);

    try {
      const existingReports = JSON.parse(
        localStorage.getItem("campusFindLostReports") || "[]"
      );

      // Prevent accidental duplicate submission
      const duplicate = existingReports.find(
        (report) =>
          report.itemName?.toLowerCase().trim() ===
            formData.itemName.toLowerCase().trim() &&
          report.location?.toLowerCase().trim() ===
            formData.location.toLowerCase().trim() &&
          report.lostDate === formData.lostDate &&
          report.status !== "Recovered"
      );

      if (duplicate) {
        setError(
          "A similar lost-item report already exists. Please check your existing reports before submitting again."
        );
        setIsSubmitting(false);
        return;
      }

      let photoData = null;

      if (photo) {
        try {
          photoData = await convertImageToDataUrl(photo);
        } catch {
          setError(
            "The selected image could not be processed. Please try another image."
          );
          setIsSubmitting(false);
          return;
        }
      }

      const newReport = {
        id: `lost-${Date.now()}`,

        // Item information
        itemName: formData.itemName.trim(),
        category: formData.category,
        brand: formData.brand.trim(),
        color: formData.color,

        // Lost information
        lostDate: formData.lostDate,
        lostTime: formData.lostTime,
        location: formData.location.trim(),

        // Description
        description: formData.description.trim(),
        identifyingDetails:
          formData.identifyingDetails.trim(),

        // Photo
        photoName: photo ? photo.name : null,
        photoData,

        // User information
        reportedBy: userName,
        reportedByEmail: userEmail,

        // Status
        status: "Searching",
        claimStatus: "Open",
        adminReviewed: false,

        // Matching
        matchStatus: "Searching for matches",
        matchScore: 0,

        // Timestamps
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      existingReports.push(newReport);

      localStorage.setItem(
        "campusFindLostReports",
        JSON.stringify(existingReports)
      );

      // Create notification
      const existingNotifications = JSON.parse(
        localStorage.getItem("campusFindNotifications") || "[]"
      );

      const notification = {
        id: `notification-${Date.now()}`,
        type: "report",
        category: "Lost Item",
        title: "Lost item report submitted",
        message: `Your report for "${newReport.itemName}" has been submitted successfully.`,
        itemId: newReport.id,
        itemName: newReport.itemName,
        email: userEmail,
        read: false,
        createdAt: new Date().toISOString(),
      };

      existingNotifications.unshift(notification);

      localStorage.setItem(
        "campusFindNotifications",
        JSON.stringify(existingNotifications)
      );

      // Small delay for professional submit experience
      await new Promise((resolve) =>
        setTimeout(resolve, 700)
      );

      setSuccess(true);

      // Navigate after success message
      setTimeout(() => {
        navigate("/lost-items");
      }, 1200);
    } catch (submitError) {
      console.error("Report submission error:", submitError);

      setError(
        "Something went wrong while submitting the report. Please try again."
      );

      setIsSubmitting(false);
    }
  };

  // =========================================================
  // FIELD COMPONENT
  // =========================================================

  const inputBase =
    "mt-1.5 w-full rounded-[3px] border-[1.5px] bg-white px-4 py-2.5 text-sm text-[#14231B] outline-none transition placeholder:text-[#8A9384] focus:border-[#B93515] focus:ring-4 focus:ring-[#B93515]/20";

  const getInputClass = (field) => {
    return `${inputBase} ${
      fieldErrors[field]
        ? "border-[#B93515] focus:border-[#B93515] focus:ring-[#B93515]/25"
        : "border-[#14231B]"
    }`;
  };

  return (
    <div className="min-h-screen bg-[#F4EFE6] text-[#14231B]">
      {/* Minimal Navbar */}
      <nav className="mx-auto flex w-full max-w-4xl items-center justify-between px-6 py-5">
        <div className="flex items-center gap-2.5">
          <svg width="28" height="28" viewBox="0 0 30 30" fill="none" aria-hidden="true">
            <path
              d="M4 9 11 3h14a2 2 0 0 1 2 2v20a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z"
              fill="#B93515"
            />
            <circle cx="12" cy="9" r="2.2" fill="#F4EFE6" />
            <path d="M10 17h12M10 22h8" stroke="#F4EFE6" strokeWidth="2" strokeLinecap="round" />
          </svg>
          <span className="font-display text-xl font-extrabold tracking-tight">
            CampusFind
          </span>
        </div>

        <button
          type="button"
          onClick={() => navigate("/dashboard")}
          className="inline-flex items-center gap-2 text-sm font-medium text-[#14231B] transition hover:text-[#B93515]"
        >
          <ArrowLeft size={17} />
          Back to Dashboard
        </button>
      </nav>

      <main className="mx-auto max-w-3xl px-6 pb-16 pt-4">
        {/* Minimal Title */}
        <div className="mb-6">
          <span className="font-mono-tag text-xs uppercase tracking-wider text-[#B93515]">
            Lost Item Report
          </span>
          <h1 className="font-display mt-1 text-3xl font-extrabold tracking-tight sm:text-4xl">
            Report a Lost Item
          </h1>
          <p className="mt-1.5 text-sm text-[#55604F]">
            Fields marked with * are required.
          </p>
        </div>

        {/* Form Card */}
        <form
          onSubmit={handleSubmit}
          className="rounded-xl border-2 border-[#14231B] bg-[#FBF8F1] p-6 shadow-[8px_8px_0_#14231B] sm:p-8"
        >
          {/* Error Banner */}
          {error && (
            <div
              role="alert"
              className="mb-6 flex items-start justify-between gap-3 border-l-[3px] border-[#B93515] bg-[#FBE9E3] px-4 py-3 text-sm text-[#8A2810]"
            >
              <div className="flex items-start gap-2.5">
                <AlertCircle size={18} className="mt-0.5 shrink-0" />
                <span>{error}</span>
              </div>
              <button type="button" onClick={() => setError("")} className="p-0.5 hover:opacity-70">
                <X size={16} />
              </button>
            </div>
          )}

          {/* Submitting Spinner Banner */}
          {isSubmitting && !success && (
            <div
              role="status"
              className="mb-6 flex items-center gap-3 border-l-[3px] border-[#14231B] bg-[#F4EFE6] px-4 py-3 text-sm font-medium text-[#14231B]"
            >
              <span className="h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-[#14231B]/30 border-t-[#B93515]" />
              <span>Submitting your lost item report...</span>
            </div>
          )}

          {/* Success Banner */}
          {success && (
            <div
              role="status"
              className="mb-6 flex items-center gap-3 border-l-[3px] border-[#1E5631] bg-[#E8F3EC] px-4 py-3 text-sm font-medium text-[#1E5631]"
            >
              <CheckCircle2 size={18} className="shrink-0" />
              <span>Report submitted! Redirecting to your lost items...</span>
            </div>
          )}

          <div className="space-y-5">
            {/* Item Name & Category */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-[#55604F]">
                  Item Name *
                </label>
                <input
                  type="text"
                  name="itemName"
                  value={formData.itemName}
                  onChange={handleChange}
                  placeholder="e.g. Black Leather Wallet"
                  className={getInputClass("itemName")}
                  maxLength={80}
                />
                {fieldErrors.itemName && (
                  <p className="mt-1 text-xs font-medium text-[#B93515]">{fieldErrors.itemName}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#55604F]">
                  Category *
                </label>
                <select
                  name="category"
                  value={formData.category}
                  onChange={handleChange}
                  className={getInputClass("category")}
                >
                  <option value="">Select category</option>
                  {categories.map((category) => (
                    <option key={category} value={category}>
                      {category}
                    </option>
                  ))}
                </select>
                {fieldErrors.category && (
                  <p className="mt-1 text-xs font-medium text-[#B93515]">{fieldErrors.category}</p>
                )}
              </div>
            </div>

            {/* Brand & Color */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-[#55604F]">
                  Brand
                </label>
                <input
                  type="text"
                  name="brand"
                  value={formData.brand}
                  onChange={handleChange}
                  placeholder="e.g. Sony, Nike, Apple"
                  className={getInputClass("brand")}
                  maxLength={60}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#55604F]">
                  Primary Color
                </label>
                <select
                  name="color"
                  value={formData.color}
                  onChange={handleChange}
                  className={getInputClass("color")}
                >
                  <option value="">Select color</option>
                  {colors.map((color) => (
                    <option key={color} value={color}>
                      {color}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Date & Time */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-[#55604F]">
                  Lost Date *
                </label>
                <input
                  type="date"
                  name="lostDate"
                  value={formData.lostDate}
                  max={today}
                  onChange={handleChange}
                  className={getInputClass("lostDate")}
                />
                {fieldErrors.lostDate && (
                  <p className="mt-1 text-xs font-medium text-[#B93515]">{fieldErrors.lostDate}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#55604F]">
                  Approximate Time *
                </label>
                <input
                  type="time"
                  name="lostTime"
                  value={formData.lostTime}
                  onChange={handleChange}
                  className={getInputClass("lostTime")}
                />
                {fieldErrors.lostTime && (
                  <p className="mt-1 text-xs font-medium text-[#B93515]">{fieldErrors.lostTime}</p>
                )}
              </div>
            </div>

            {/* Location */}
            <div>
              <label className="block text-xs font-semibold text-[#55604F]">
                Last Seen Location *
              </label>
              <input
                type="text"
                name="location"
                value={formData.location}
                onChange={handleChange}
                placeholder="e.g. Central Library, 2nd Floor"
                className={getInputClass("location")}
                maxLength={120}
              />
              {fieldErrors.location && (
                <p className="mt-1 text-xs font-medium text-[#B93515]">{fieldErrors.location}</p>
              )}
            </div>

            {/* Description */}
            <div>
              <div className="flex items-center justify-between">
                <label className="block text-xs font-semibold text-[#55604F]">
                  Description *
                </label>
                <span className="text-[11px] text-[#8A9384]">
                  {formData.description.length}/500
                </span>
              </div>
              <textarea
                name="description"
                value={formData.description}
                onChange={handleChange}
                rows={3}
                maxLength={500}
                placeholder="Describe material, size, condition, or accessories..."
                className={`${getInputClass("description")} resize-none`}
              />
              {fieldErrors.description && (
                <p className="mt-1 text-xs font-medium text-[#B93515]">{fieldErrors.description}</p>
              )}
            </div>

            {/* Identifying Details */}
            <div>
              <div className="flex items-center justify-between">
                <label className="block text-xs font-semibold text-[#55604F]">
                  Unique Identifying Details
                </label>
                <span className="text-[11px] text-[#8A9384]">
                  {formData.identifyingDetails.length}/400
                </span>
              </div>
              <textarea
                name="identifyingDetails"
                value={formData.identifyingDetails}
                onChange={handleChange}
                rows={2}
                maxLength={400}
                placeholder="Stickers, scratches, initials, or hidden marks (no passwords)..."
                className={`${getInputClass("identifyingDetails")} resize-none`}
              />
              {fieldErrors.identifyingDetails && (
                <p className="mt-1 text-xs font-medium text-[#B93515]">
                  {fieldErrors.identifyingDetails}
                </p>
              )}
            </div>

            {/* Compact Photo Upload */}
            <div>
              <label className="block text-xs font-semibold text-[#55604F]">
                Photo (Optional)
              </label>

              {!photo ? (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="mt-1.5 flex w-full items-center justify-center gap-2.5 rounded-[3px] border-[1.5px] border-dashed border-[#14231B] bg-[#F4EFE6] px-4 py-4 text-sm font-medium text-[#55604F] transition hover:border-[#B93515] hover:bg-[#FBE9E3] hover:text-[#B93515]"
                >
                  <Upload size={17} />
                  <span>Upload photo (PNG, JPG up to 5MB)</span>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/jpg"
                    onChange={handlePhotoChange}
                    className="hidden"
                  />
                </button>
              ) : (
                <div className="mt-1.5 flex items-center justify-between gap-3 rounded-[3px] border-[1.5px] border-[#14231B] bg-[#F4EFE6] p-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <img
                      src={photoPreview}
                      alt="Lost item preview"
                      className="h-12 w-12 shrink-0 rounded border border-[#14231B] object-cover"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-[#14231B]">
                        {photo.name}
                      </p>
                      <p className="text-xs text-[#55604F]">
                        {(photo.size / 1024 / 1024).toFixed(2)} MB
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={removePhoto}
                    className="rounded p-1.5 text-[#B93515] transition hover:bg-[#FBE9E3]"
                    title="Remove photo"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              )}
            </div>

            {/* Submit Button with Spinning Spiral */}
            <button
              type="submit"
              disabled={isSubmitting || success}
              className="mt-2 flex w-full items-center justify-center gap-2.5 rounded-[3px] bg-[#B93515] px-6 py-3.5 text-[15px] font-semibold text-white transition hover:-translate-y-0.5 hover:bg-[#9E2D11] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#B93515]/30 disabled:cursor-not-allowed disabled:opacity-70 disabled:hover:translate-y-0"
            >
              {isSubmitting ? (
                <>
                  <span className="h-5 w-5 animate-spin rounded-full border-2 border-white/35 border-t-white" />
                  <span>Submitting Report...</span>
                </>
              ) : success ? (
                <>
                  <CheckCircle2 size={18} />
                  <span>Report Submitted</span>
                </>
              ) : (
                <>
                  <span>Submit Lost Item Report</span>
                  <ChevronRight size={17} />
                </>
              )}
            </button>
          </div>
        </form>
      </main>
    </div>
  );
}

export default ReportLost;
