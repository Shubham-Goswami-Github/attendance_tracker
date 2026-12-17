
import React, { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import {
  Download,
  FileSpreadsheet,
  X,
  LoaderCircle
} from "lucide-react";

import {
  downloadWorkReportExcel,
  filterWorkReport
} from "./workReportUtils";

const statuses = [
  "All",
  "Present",
  "Absent",
  "Leave",
  "Sick Leave",
  "Holiday",
  "Week Off"
];

export default function WorkReportExport({ attendance }) {
  const [open, setOpen] = useState(false);
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [status, setStatus] = useState("All");
  const [downloading, setDownloading] = useState(false);

  const filters = { fromDate, toDate, status };

  const rows = useMemo(
    () => filterWorkReport(attendance || [], filters),
    [attendance, fromDate, toDate, status]
  );

  const invalidRange =
    fromDate && toDate && fromDate > toDate;

  async function download() {
    if (invalidRange || !rows.length || downloading) return;

    try {
      setDownloading(true);

      await downloadWorkReportExcel(rows, filters);

      setOpen(false);
    } catch (error) {
      console.error("Excel export failed:", error);
      alert("Unable to generate Excel file. Please try again.");
    } finally {
      setDownloading(false);
    }
  }

  function resetFilters() {
    setFromDate("");
    setToDate("");
    setStatus("All");
  }

  return (
    <>
      <button
        className="btn secondary"
        onClick={() => setOpen(true)}
        type="button"
      >
        <Download size={16} />
        Download Excel
      </button>

      {open &&
        createPortal(
          <div
            className="modal-backdrop export-backdrop"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget && !downloading) {
                setOpen(false);
              }
            }}
          >
            <section
              className="modal export-modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="export-title"
            >
              <div className="modal-head">
                <div>
                  <div className="eyebrow">
                    OFFICIAL ATTENDANCE REPORT
                  </div>

                  <h2 id="export-title">
                    Download Work Report
                  </h2>
                </div>

                <button
                  className="icon-button"
                  onClick={() => setOpen(false)}
                  disabled={downloading}
                  aria-label="Close export options"
                  type="button"
                >
                  <X size={17} />
                </button>
              </div>

              <p className="export-help">
                Download your attendance and daily work report
                in the official company Excel format.
              </p>

              <div className="export-date-grid">
                <div className="field">
                  <label htmlFor="export-from">
                    From Date
                  </label>

                  <input
                    id="export-from"
                    type="date"
                    value={fromDate}
                    max={toDate || undefined}
                    onChange={(event) =>
                      setFromDate(event.target.value)
                    }
                  />
                </div>

                <div className="field">
                  <label htmlFor="export-to">
                    To Date
                  </label>

                  <input
                    id="export-to"
                    type="date"
                    value={toDate}
                    min={fromDate || undefined}
                    onChange={(event) =>
                      setToDate(event.target.value)
                    }
                  />
                </div>
              </div>

              <div className="field export-status-field">
                <label htmlFor="export-status">
                  Attendance Status
                </label>

                <select
                  id="export-status"
                  value={status}
                  onChange={(event) =>
                    setStatus(event.target.value)
                  }
                >
                  {statuses.map((item) => (
                    <option key={item} value={item}>
                      {item === "All"
                        ? "Download All Statuses"
                        : `Only ${item}`}
                    </option>
                  ))}
                </select>
              </div>

              <div className="export-preview">
                <FileSpreadsheet size={20} />

                <div>
                  <strong>
                    {invalidRange
                      ? "Invalid date range"
                      : `${rows.length} records found`}
                  </strong>

                  <p>
                    {invalidRange
                      ? "Please select a valid date range."
                      : "Official Excel (.xlsx) format"}
                  </p>
                </div>
              </div>

              <div className="modal-actions">
                <button
                  className="btn secondary"
                  onClick={resetFilters}
                  disabled={downloading}
                  type="button"
                >
                  Reset
                </button>

                <button
                  className="btn secondary"
                  onClick={() => setOpen(false)}
                  disabled={downloading}
                  type="button"
                >
                  Cancel
                </button>

                <button
                  className="btn primary"
                  onClick={download}
                  disabled={
                    invalidRange ||
                    !rows.length ||
                    downloading
                  }
                  type="button"
                >
                  {downloading ? (
                    <>
                      <LoaderCircle
                        size={16}
                        className="spin"
                      />
                      Generating...
                    </>
                  ) : (
                    <>
                      <Download size={16} />
                      Download .xlsx
                    </>
                  )}
                </button>
              </div>
            </section>
          </div>,
          document.body
        )}
    </>
  );
}
