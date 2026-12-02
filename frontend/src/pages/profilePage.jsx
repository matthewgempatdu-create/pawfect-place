
import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import TextAreaField from "../components/textAreaComponent";
import { apiRequest, apiBlobRequest } from "../services/apiService";
import { clearSession, updateSessionUser } from "../services/sessionService";

const EMPTY_PROFILE = {
  fullName: "",
  nickname: "",
  bio: "",
  birthday: "",
  gender: "",
  city: "",
  phone: "",
  address: "",
  facebookUrl: "",
  instagramUrl: "",
  housingType: "",
  housingOwnership: "",
  hasYard: null,
  householdMembers: "",
  otherPets: "",
  petExperience: "",
  preferredSpecies: "",
  preferredSize: "",
};

function ProfileField({
  id,
  label,
  value,
  onChange,
  type = "text",
  placeholder = "",
  optional = false,
  maxLength,
}) {
  return (
    <div className="field">
      <label htmlFor={id}>
        {label}
        {optional && <span className="field__optional"> (optional)</span>}
      </label>
      <input
        id={id}
        name={id}
        type={type}
        value={value ?? ""}
        onChange={onChange}
        placeholder={placeholder}
        maxLength={maxLength}
      />
    </div>
  );
}

function ProfileSelect({
  id,
  label,
  value,
  onChange,
  options,
  optional = false,
}) {
  return (
    <div className="field">
      <label htmlFor={id}>
        {label}
        {optional && <span className="field__optional"> (optional)</span>}
      </label>
      <select id={id} name={id} value={value ?? ""} onChange={onChange}>
        <option value="">Select an option</option>
        {options.map((option) => {
          const optionValue =
            typeof option === "string" ? option : option.value;
          const optionLabel =
            typeof option === "string" ? option : option.label;

          return (
            <option key={optionValue} value={optionValue}>
              {optionLabel}
            </option>
          );
        })}
      </select>
    </div>
  );
}

function ProfileConfirmDialog({
  title,
  message,
  confirmLabel,
  busyLabel,
  busy,
  error,
  password,
  onPasswordChange,
  onConfirm,
  onCancel,
}) {
  useEffect(() => {
    const handleKey = (event) => {
      if (event.key === "Escape" && !busy) onCancel();
    };

    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [busy, onCancel]);

  return (
    <div
      className="dialog-overlay"
      role="presentation"
      onClick={busy ? undefined : onCancel}
    >
      <div
        className="dialog"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="profile-confirm-title"
        aria-describedby="profile-confirm-message"
        onClick={(event) => event.stopPropagation()}
      >
        <h2 id="profile-confirm-title" className="dialog__title">
          {title}
        </h2>

        <p id="profile-confirm-message" className="dialog__text">
          {message}
        </p>

        {password !== undefined && (
          <div className="field profile-dialog__field">
            <label htmlFor="profile-confirm-password">Current password</label>
            <input
              id="profile-confirm-password"
              type="password"
              value={password}
              onChange={(event) => onPasswordChange(event.target.value)}
              autoComplete="current-password"
              disabled={busy}
            />
          </div>
        )}

        {error && (
          <div className="notice notice--error" role="alert">
            {error}
          </div>
        )}

        <div className="dialog__actions">
          <button
            type="button"
            className="btn btn--ghost"
            onClick={onCancel}
            disabled={busy}
            autoFocus
          >
            Cancel
          </button>
          <button
            type="button"
            className="btn btn--danger"
            onClick={onConfirm}
            disabled={busy}
          >
            {busy ? busyLabel : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export function AdopterProfile() {
  const navigate = useNavigate();
  const photoInputRef = useRef(null);

  const [profile, setProfile] = useState(EMPTY_PROFILE);
  const [email, setEmail] = useState("");
  const [profilePhoto, setProfilePhoto] = useState("");
  const [loading, setLoading] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [savingEmail, setSavingEmail] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [notice, setNotice] = useState(null);
  const [profileError, setProfileError] = useState("");
  const [photoError, setPhotoError] = useState("");
  const [emailError, setEmailError] = useState("");
  const [passwordError, setPasswordError] = useState("");

  const [emailValues, setEmailValues] = useState({
    currentPassword: "",
    newEmail: "",
  });

  const [passwordValues, setPasswordValues] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });

  // Controls which account security form is currently visible.
  const [activeSecurityForm, setActiveSecurityForm] = useState(null);

  const [dialog, setDialog] = useState(null);
  const [dialogPassword, setDialogPassword] = useState("");
  const [dialogError, setDialogError] = useState("");
  const [dialogBusy, setDialogBusy] = useState(false);

  const loadProfilePhoto = useCallback(async () => {
    try {
      const blob = await apiBlobRequest("/profile/photo");
      const url = URL.createObjectURL(blob);

      setProfilePhoto((previous) => {
        if (previous) URL.revokeObjectURL(previous);
        return url;
      });
    } catch {
      setProfilePhoto((previous) => {
        if (previous) URL.revokeObjectURL(previous);
        return "";
      });
    }
  }, []);

  const loadProfile = useCallback(async () => {
    setLoading(true);
    setProfileError("");

    try {
      const data = await apiRequest("/profile");
      const savedProfile = data.profile || data;

      setProfile({
        ...EMPTY_PROFILE,
        ...savedProfile,
        hasYard:
          savedProfile.hasYard === null || savedProfile.hasYard === undefined
            ? null
            : Boolean(savedProfile.hasYard),
      });

      setEmail(savedProfile.email || "");
      await loadProfilePhoto();
    } catch (error) {
      setProfileError(error.message);
    } finally {
      setLoading(false);
    }
  }, [loadProfilePhoto]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  useEffect(() => {
    return () => {
      if (profilePhoto) {
        URL.revokeObjectURL(profilePhoto);
      }
    };
  }, [profilePhoto]);

  const handleProfileChange = (event) => {
    const { name, value } = event.target;

    setProfile((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  const handleYardChange = (event) => {
    const value = event.target.value;

    setProfile((previous) => ({
      ...previous,
      hasYard: value === "" ? null : value === "true",
    }));
  };

  const handleEmailChange = (event) => {
    const { name, value } = event.target;

    setEmailValues((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  const handlePasswordChange = (event) => {
    const { name, value } = event.target;

    setPasswordValues((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  const handleSaveProfile = async (event) => {
    event.preventDefault();
    setNotice(null);
    setProfileError("");

    if (profile.fullName.trim().length < 2) {
      setProfileError("Please enter your full name.");
      return;
    }

    setSavingProfile(true);

    try {
      const data = await apiRequest("/profile", {
        method: "PUT",
        body: {
          ...profile,
          fullName: profile.fullName.trim(),
          hasYard: profile.hasYard,
        },
      });

      const savedProfile = data.profile || profile;

      setProfile((previous) => ({
        ...previous,
        ...savedProfile,
      }));

      updateSessionUser({
        fullName: savedProfile.fullName,
        nickname: savedProfile.nickname,
        profileUpdatedAt: Date.now(),
      });

      setNotice({
        type: "success",
        message: data.message || "Your profile has been updated successfully.",
      });
    } catch (error) {
      setProfileError(error.message);
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePhotoSelection = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";

    if (!file) return;

    setPhotoError("");

    const allowedTypes = ["image/jpeg", "image/png", "image/webp"];

    if (!allowedTypes.includes(file.type)) {
      setPhotoError("Only JPG, PNG, or WEBP images are allowed.");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setPhotoError("Your profile picture must be 5 MB or smaller.");
      return;
    }

    const formData = new FormData();
    formData.append("photo", file);

    setUploadingPhoto(true);

    try {
      await apiRequest("/profile/photo", {
        method: "POST",
        body: formData,
      });

      await loadProfilePhoto();

      updateSessionUser({
        profileUpdatedAt: Date.now(),
      });

      setNotice({
        type: "success",
        message: "Your profile picture has been updated.",
      });
    } catch (error) {
      setPhotoError(error.message);
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleRemovePhoto = async () => {
    setDialogBusy(true);
    setDialogError("");

    try {
      await apiRequest("/profile/photo", {
        method: "DELETE",
      });

      setProfilePhoto((previous) => {
        if (previous) URL.revokeObjectURL(previous);
        return "";
      });

      updateSessionUser({
        profileUpdatedAt: Date.now(),
      });

      setDialog(null);
      setNotice({
        type: "success",
        message: "Your profile picture has been removed.",
      });
    } catch (error) {
      setDialogError(error.message);
    } finally {
      setDialogBusy(false);
    }
  };

  const handleEmailSubmit = async (event) => {
    event.preventDefault();
    setEmailError("");
    setNotice(null);

    if (!emailValues.currentPassword || !emailValues.newEmail.trim()) {
      setEmailError("Please complete both email fields.");
      return;
    }

    setSavingEmail(true);

    try {
      const data = await apiRequest("/profile/email", {
        method: "PUT",
        body: {
          currentPassword: emailValues.currentPassword,
          newEmail: emailValues.newEmail.trim(),
        },
      });

      setEmail(data.email || emailValues.newEmail.trim());
      setEmailValues({ currentPassword: "", newEmail: "" });

      setActiveSecurityForm(null);

      setNotice({
        type: "success",
        message: data.message || "Your email address has been updated.",
      });
    } catch (error) {
      setEmailError(error.message);
    } finally {
      setSavingEmail(false);
    }
  };

  const handlePasswordSubmit = async (event) => {
    event.preventDefault();
    setPasswordError("");
    setNotice(null);

    if (
      !passwordValues.currentPassword ||
      !passwordValues.newPassword ||
      !passwordValues.confirmPassword
    ) {
      setPasswordError("Please complete all password fields.");
      return;
    }

    if (passwordValues.newPassword.length < 8) {
      setPasswordError("Your new password must contain at least 8 characters.");
      return;
    }

    if (passwordValues.newPassword !== passwordValues.confirmPassword) {
      setPasswordError("Your new password and confirmation do not match.");
      return;
    }

    setSavingPassword(true);

    try {
      const data = await apiRequest("/profile/password", {
        method: "PUT",
        body: passwordValues,
      });

      setPasswordValues({
        currentPassword: "",
        newPassword: "",
        confirmPassword: "",
      });

      setActiveSecurityForm(null);

      setNotice({
        type: "success",
        message: data.message || "Your password has been changed.",
      });
    } catch (error) {
      setPasswordError(error.message);
    } finally {
      setSavingPassword(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (!dialogPassword) {
      setDialogError("Please enter your current password.");
      return;
    }

    setDialogBusy(true);
    setDialogError("");

    try {
      const data = await apiRequest("/profile", {
        method: "DELETE",
        body: {
          currentPassword: dialogPassword,
        },
      });

      setDialog(null);
      clearSession();

      navigate("/login", {
        replace: true,
        state: {
          notice: data.message || "Your account has been deleted.",
        },
      });
    } catch (error) {
      setDialogError(error.message);
    } finally {
      setDialogBusy(false);
    }
  };

  const closeDialog = () => {
    if (dialogBusy) return;
    setDialog(null);
    setDialogPassword("");
    setDialogError("");
  };

  const toggleSecurityForm = (form) => {
    setActiveSecurityForm((current) => (current === form ? null : form));
    setEmailError("");
    setPasswordError("");
    setNotice(null);
  };

  if (loading) {
    return (
      <section className="page-section">
        <h1 className="page-title">My Profile</h1>
        <p className="status-text">Loading your profile...</p>
      </section>
    );
  }

  if (profileError && !profile.fullName) {
    return (
      <section className="page-section">
        <h1 className="page-title">My Profile</h1>
        <div className="notice notice--error" role="alert">
          {profileError}{" "}
          <button type="button" className="link-button" onClick={loadProfile}>
            Try again
          </button>
        </div>
      </section>
    );
  }

  const initials = (profile.nickname || profile.fullName || "A")
    .trim()
    .charAt(0)
    .toUpperCase();

  return (
    <section className="page-section profile-page">
      <h1 className="page-title">My Profile</h1>
      <p className="page-subtitle">
        Manage your personal information and adoption preferences.
      </p>

      {notice && (
        <div className={`notice notice--${notice.type}`} role="status">
          {notice.message}
        </div>
      )}

      <section className="panel profile-overview">
        <div className="profile-overview__photo">
          {profilePhoto ? (
            <img src={profilePhoto} alt="Your profile" />
          ) : (
            <span>{initials}</span>
          )}
        </div>

        <div className="profile-overview__info">
          <h2>{profile.nickname || profile.fullName || "Your profile"}</h2>
          <p>{email}</p>

          <div className="profile-photo-actions">
            <button
              type="button"
              className="btn btn--dark btn--small"
              onClick={() => photoInputRef.current?.click()}
              disabled={uploadingPhoto}
            >
              {uploadingPhoto ? "Uploading..." : "Change photo"}
            </button>

            {profilePhoto && (
              <button
                type="button"
                className="btn btn--ghost btn--small"
                onClick={() => {
                  setDialog("remove-photo");
                  setDialogError("");
                }}
              >
                Remove photo
              </button>
            )}
          </div>

          <input
            ref={photoInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handlePhotoSelection}
            hidden
          />

          {photoError && (
            <p className="field__error" role="alert">
              {photoError}
            </p>
          )}

          <p className="profile-photo-hint">
            JPG, PNG, or WEBP. Maximum size: 5 MB.
          </p>
        </div>
      </section>

      <form className="profile-form" onSubmit={handleSaveProfile}>
        <section className="panel profile-section">
          <div className="profile-section__heading">
            <h2 className="panel__title">Personal information</h2>
            <p>Tell us a little about yourself.</p>
          </div>

          <div className="profile-fields">
            <ProfileField
              id="fullName"
              label="Full name"
              value={profile.fullName}
              onChange={handleProfileChange}
              maxLength={100}
            />

            <ProfileField
              id="nickname"
              label="Nickname"
              value={profile.nickname}
              onChange={handleProfileChange}
              placeholder="What should we call you?"
              optional
              maxLength={50}
            />

            <ProfileField
              id="birthday"
              label="Birthday"
              type="date"
              value={profile.birthday}
              onChange={handleProfileChange}
              optional
            />

            <ProfileSelect
              id="gender"
              label="Gender"
              value={profile.gender}
              onChange={handleProfileChange}
              options={["Male", "Female", "Prefer not to say"]}
              optional
            />

            <ProfileField
              id="phone"
              label="Phone number"
              value={profile.phone}
              onChange={handleProfileChange}
              placeholder="e.g. 09XXXXXXXXX"
              optional
              maxLength={20}
            />

            <ProfileField
              id="city"
              label="City"
              value={profile.city}
              onChange={handleProfileChange}
              placeholder="Your city"
              optional
              maxLength={100}
            />

            <div className="profile-fields__wide">
              <ProfileField
                id="address"
                label="Complete address"
                value={profile.address}
                onChange={handleProfileChange}
                placeholder="Street, barangay, city"
                optional
                maxLength={255}
              />
            </div>

            <div className="profile-fields__wide">
              <TextAreaField
                id="bio"
                name="bio"
                label="About me"
                value={profile.bio}
                onChange={handleProfileChange}
                placeholder="Write a short introduction about yourself"
                optional
                rows={4}
              />
            </div>
          </div>
        </section>

        <section className="panel profile-section">
          <div className="profile-section__heading">
            <h2 className="panel__title">Social media</h2>
            <p>Optional links to your social media accounts.</p>
          </div>

          <div className="profile-fields">
            <ProfileField
              id="facebookUrl"
              label="Facebook profile link"
              value={profile.facebookUrl}
              onChange={handleProfileChange}
              placeholder="https://facebook.com/yourprofile"
              optional
              maxLength={255}
            />

            <ProfileField
              id="instagramUrl"
              label="Instagram profile link"
              value={profile.instagramUrl}
              onChange={handleProfileChange}
              placeholder="https://instagram.com/yourprofile"
              optional
              maxLength={255}
            />
          </div>
        </section>

        <section className="panel profile-section">
          <div className="profile-section__heading">
            <h2 className="panel__title">Living environment</h2>
            <p>Help the shelter understand the home an animal may be joining.</p>
          </div>

          <div className="profile-fields">
            <ProfileSelect
              id="housingType"
              label="Type of housing"
              value={profile.housingType}
              onChange={handleProfileChange}
              options={["House", "Apartment", "Condo"]}
              optional
            />

            <ProfileSelect
              id="housingOwnership"
              label="Housing ownership"
              value={profile.housingOwnership}
              onChange={handleProfileChange}
              options={["Own", "Rent"]}
              optional
            />

            <ProfileSelect
              id="hasYard"
              label="Do you have a yard?"
              value={
                profile.hasYard === null
                  ? ""
                  : profile.hasYard
                    ? "true"
                    : "false"
              }
              onChange={handleYardChange}
              options={[
                { value: "true", label: "Yes" },
                { value: "false", label: "No" },
              ]}
              optional
            />

            <ProfileField
              id="householdMembers"
              label="Who lives in your household?"
              value={profile.householdMembers}
              onChange={handleProfileChange}
              placeholder="e.g. 2 adults and 1 child"
              optional
              maxLength={255}
            />
          </div>
        </section>

        <section className="panel profile-section">
          <div className="profile-section__heading">
            <h2 className="panel__title">Pet information</h2>
            <p>Share details about your current pets and previous experience.</p>
          </div>

          <div className="profile-fields">
            <div className="profile-fields__wide">
              <TextAreaField
                id="otherPets"
                name="otherPets"
                label="Do you currently have other pets?"
                value={profile.otherPets}
                onChange={handleProfileChange}
                placeholder="Tell us about any pets currently living with you."
                optional
                rows={4}
              />
            </div>

            <div className="profile-fields__wide">
              <TextAreaField
                id="petExperience"
                name="petExperience"
                label="Previous experience with pets"
                value={profile.petExperience}
                onChange={handleProfileChange}
                placeholder="Share your experience caring for animals."
                optional
                rows={4}
              />
            </div>
          </div>
        </section>

        <section className="panel profile-section">
          <div className="profile-section__heading">
            <h2 className="panel__title">Adoption preferences</h2>
            <p>Let us know what kind of animal you are interested in adopting.</p>
          </div>

          <div className="profile-fields">
            <ProfileField
              id="preferredSpecies"
              label="Preferred species"
              value={profile.preferredSpecies}
              onChange={handleProfileChange}
              placeholder="e.g. Dog, Cat, or No preference"
              optional
              maxLength={100}
            />

            <ProfileField
              id="preferredSize"
              label="Preferred size"
              value={profile.preferredSize}
              onChange={handleProfileChange}
              placeholder="e.g. Small, Medium, Large, or No preference"
              optional
              maxLength={100}
            />
          </div>
        </section>

        {profileError && (
          <div className="notice notice--error" role="alert">
            {profileError}
          </div>
        )}

        <div className="profile-save-actions">
          <button
            type="submit"
            className="btn btn--dark"
            disabled={savingProfile}
          >
            {savingProfile ? "Saving changes..." : "Save profile"}
          </button>
        </div>
      </form>

      {/* ACCOUNT SECURITY */}
      <section className="panel profile-section">
        <div className="profile-section__heading">
          <h2 className="panel__title">Account security</h2>
          <p>Manage your login email and password.</p>
        </div>

        <div className="profile-photo-actions">
          <button
            type="button"
            className="btn btn--dark"
            onClick={() => toggleSecurityForm("email")}
            aria-expanded={activeSecurityForm === "email"}
          >
            {activeSecurityForm === "email" ? "Close email form" : "Update email"}
          </button>

          <button
            type="button"
            className="btn btn--dark"
            onClick={() => toggleSecurityForm("password")}
            aria-expanded={activeSecurityForm === "password"}
          >
            {activeSecurityForm === "password"
              ? "Close password form"
              : "Change password"}
          </button>
        </div>

        {activeSecurityForm === "email" && (
          <form className="profile-security-form" onSubmit={handleEmailSubmit}>
            <h3>Change email address</h3>
            <p className="profile-current-value">Current email: {email}</p>

            <div className="profile-fields">
              <ProfileField
                id="email-currentPassword"
                label="Current password"
                type="password"
                value={emailValues.currentPassword}
                onChange={(event) =>
                  setEmailValues((previous) => ({
                    ...previous,
                    currentPassword: event.target.value,
                  }))
                }
              />

              <ProfileField
                id="email-newEmail"
                label="New email address"
                type="email"
                value={emailValues.newEmail}
                onChange={(event) =>
                  setEmailValues((previous) => ({
                    ...previous,
                    newEmail: event.target.value,
                  }))
                }
              />
            </div>

            {emailError && (
              <div className="notice notice--error" role="alert">
                {emailError}
              </div>
            )}

            <div className="profile-photo-actions">
              <button
                type="submit"
                className="btn btn--dark"
                disabled={savingEmail}
              >
                {savingEmail ? "Updating..." : "Save new email"}
              </button>

              <button
                type="button"
                className="btn btn--ghost"
                onClick={() => toggleSecurityForm(null)}
                disabled={savingEmail}
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        {activeSecurityForm === "password" && (
          <form className="profile-security-form" onSubmit={handlePasswordSubmit}>
            <h3>Change password</h3>

            <div className="profile-fields">
              <ProfileField
                id="password-currentPassword"
                label="Current password"
                type="password"
                value={passwordValues.currentPassword}
                onChange={(event) =>
                  setPasswordValues((previous) => ({
                    ...previous,
                    currentPassword: event.target.value,
                  }))
                }
              />

              <ProfileField
                id="password-newPassword"
                label="New password"
                type="password"
                value={passwordValues.newPassword}
                onChange={(event) =>
                  setPasswordValues((previous) => ({
                    ...previous,
                    newPassword: event.target.value,
                  }))
                }
              />

              <ProfileField
                id="password-confirmPassword"
                label="Confirm new password"
                type="password"
                value={passwordValues.confirmPassword}
                onChange={(event) =>
                  setPasswordValues((previous) => ({
                    ...previous,
                    confirmPassword: event.target.value,
                  }))
                }
              />
            </div>

            {passwordError && (
              <div className="notice notice--error" role="alert">
                {passwordError}
              </div>
            )}

            <div className="profile-photo-actions">
              <button
                type="submit"
                className="btn btn--dark"
                disabled={savingPassword}
              >
                {savingPassword ? "Changing..." : "Save new password"}
              </button>

              <button
                type="button"
                className="btn btn--ghost"
                onClick={() => toggleSecurityForm(null)}
                disabled={savingPassword}
              >
                Cancel
              </button>
            </div>
          </form>
        )}
      </section>

      <section className="panel profile-section profile-danger-zone">
        <div className="profile-section__heading">
          <h2 className="panel__title">Delete account</h2>
          <p>
            Deleting your account will anonymize your personal information. Your
            adoption history may be retained for record-keeping.
          </p>
        </div>

        <button
          type="button"
          className="btn btn--danger"
          onClick={() => {
            setDialog("delete-account");
            setDialogPassword("");
            setDialogError("");
          }}
        >
          Delete my account
        </button>
      </section>

      {dialog && (
        <ProfileConfirmDialog
          title={
            dialog === "delete-account"
              ? "Delete your account?"
              : "Remove your profile picture?"
          }
          message={
            dialog === "delete-account"
              ? "This action cannot be undone. Your personal account information will be anonymized. You may not be able to delete your account while you have pending or approved adoption applications."
              : "Your current profile picture will be removed. You can upload another one later."
          }
          confirmLabel={
            dialog === "delete-account" ? "Delete account" : "Remove photo"
          }
          busyLabel={
            dialog === "delete-account" ? "Deleting..." : "Removing..."
          }
          busy={dialogBusy}
          error={dialogError}
          password={dialog === "delete-account" ? dialogPassword : undefined}
          onPasswordChange={setDialogPassword}
          onConfirm={
            dialog === "delete-account" ? handleDeleteAccount : handleRemovePhoto
          }
          onCancel={closeDialog}
        />
      )}
    </section>
  );
}
