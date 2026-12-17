
import ExcelJS from "exceljs";

/* =========================================
   1. EMPLOYEE AND COMPANY CONFIGURATION
========================================= */

const REPORT_CONFIG = {
  company: "Oasys Tech Solutions Pvt Ltd",

  employeeName: "SHUBHAM DAS GOSWAMI",

  designation: "SOFTWARE SUPPORT",

  footerDesignation: "Software Support Engineer",

  contactNumber: "",

  project: "RCS COMPUTERIZATION PROJECT",

  location: "RANCHI",

  approvedBy: "Approved By -"
};


/* =========================================
   2. DATE UTILITIES
========================================= */

const pad = (value) => String(value).padStart(2, "0");

export function reportDateToDate(row) {
  const value = row?.date ?? row?.id;

  if (!value) return null;

  // Already a JavaScript Date
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return null;

    return new Date(
      value.getFullYear(),
      value.getMonth(),
      value.getDate()
    );
  }

  const input = String(value).trim();

  // DD-MM-YYYY or DD/MM/YYYY
  const displayMatch = input.match(
    /^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/
  );

  if (displayMatch) {
    const [, day, month, year] = displayMatch;

    const date = new Date(
      Number(year),
      Number(month) - 1,
      Number(day)
    );

    if (
      date.getFullYear() !== Number(year) ||
      date.getMonth() !== Number(month) - 1 ||
      date.getDate() !== Number(day)
    ) {
      return null;
    }

    return date;
  }

  // YYYY-MM-DD
  const isoMatch = input.match(
    /^(\d{4})-(\d{1,2})-(\d{1,2})$/
  );

  if (isoMatch) {
    const [, year, month, day] = isoMatch;

    const date = new Date(
      Number(year),
      Number(month) - 1,
      Number(day)
    );

    if (
      date.getFullYear() !== Number(year) ||
      date.getMonth() !== Number(month) - 1 ||
      date.getDate() !== Number(day)
    ) {
      return null;
    }

    return date;
  }

  return null;
}

export function reportDateToIso(row) {
  const date = reportDateToDate(row);

  if (!date) return "";

  return [
    date.getFullYear(),
    pad(date.getMonth() + 1),
    pad(date.getDate())
  ].join("-");
}


/* =========================================
   3. STATUS UTILITIES
========================================= */

function normalizeStatus(status) {
  return String(status || "Unknown")
    .trim()
    .split(/[\n(]/)[0]
    .trim()
    .toLowerCase();
}


/* =========================================
   4. FILTER ATTENDANCE RECORDS
========================================= */

export function filterWorkReport(
  rows,
  { fromDate, toDate, status }
) {
  return (rows || [])
    .filter((row) => {
      const date = reportDateToIso(row);

      if (!date) return false;

      const rowStatus = normalizeStatus(row.status);

      const matchesFrom =
        !fromDate || date >= fromDate;

      const matchesTo =
        !toDate || date <= toDate;

      const matchesStatus =
        status === "All" ||
        rowStatus === status.toLowerCase();

      return (
        matchesFrom &&
        matchesTo &&
        matchesStatus
      );
    })
    .sort((a, b) => {
      return (
        reportDateToDate(a) -
        reportDateToDate(b)
      );
    });
}


/* =========================================
   5. EXCEL DESIGN CONSTANTS
========================================= */

const COLORS = {
  navy: "203864",
  blue: "D9EAF7",
  lightBlue: "EAF2F8",
  white: "FFFFFF",
  black: "000000",
  border: "808080",
  lightGray: "F2F2F2",
  green: "E2F0D9",
  red: "FCE4D6",
  yellow: "FFF2CC",
  gray: "E7E6E6"
};

const thinBorder = {
  top: { style: "thin", color: { argb: COLORS.border } },
  left: { style: "thin", color: { argb: COLORS.border } },
  bottom: { style: "thin", color: { argb: COLORS.border } },
  right: { style: "thin", color: { argb: COLORS.border } }
};

function setCellBorder(cell) {
  cell.border = thinBorder;
}

function setMergedRangeBorder(
  worksheet,
  startRow,
  endRow,
  startCol,
  endCol
) {
  for (let row = startRow; row <= endRow; row++) {
    for (let col = startCol; col <= endCol; col++) {
      setCellBorder(worksheet.getCell(row, col));
    }
  }
}

function getStatusColor(status) {
  const normalized = normalizeStatus(status);

  if (normalized === "present") return COLORS.green;

  if (normalized === "absent") return COLORS.red;

  if (
    normalized === "holiday" ||
    normalized === "week off"
  ) {
    return COLORS.yellow;
  }

  if (
    normalized === "leave" ||
    normalized === "sick leave"
  ) {
    return COLORS.gray;
  }

  return COLORS.white;
}


/* =========================================
   6. MONTH INFORMATION
========================================= */

function getReportMonth(rows) {
  const months = [
    "JANUARY",
    "FEBRUARY",
    "MARCH",
    "APRIL",
    "MAY",
    "JUNE",
    "JULY",
    "AUGUST",
    "SEPTEMBER",
    "OCTOBER",
    "NOVEMBER",
    "DECEMBER"
  ];

  const uniqueMonths = [
    ...new Set(
      rows
        .map((row) => {
          const date = reportDateToDate(row);

          if (!date) return null;

          return months[date.getMonth()];
        })
        .filter(Boolean)
    )
  ];

  return uniqueMonths.join(" - ") || "ALL MONTHS";
}


/* =========================================
   7. AUTOMATIC ROW HEIGHT
========================================= */

function calculateRowHeight(description) {
  const text = String(description || "");

  // Approximately 95 characters per line
  const estimatedLines = Math.max(
    1,
    ...text.split("\n").map((line) =>
      Math.ceil(line.length / 95)
    )
  );

  return Math.min(
    Math.max(estimatedLines * 18, 25),
    180
  );
}


/* =========================================
   8. CREATE EXCEL WORKBOOK
========================================= */

export async function downloadWorkReportExcel(
  rows,
  filters
) {
  if (!rows || rows.length === 0) {
    throw new Error("No attendance records available.");
  }

  const workbook = new ExcelJS.Workbook();

  workbook.creator = REPORT_CONFIG.employeeName;
  workbook.lastModifiedBy = REPORT_CONFIG.employeeName;
  workbook.subject = "Official Attendance and Work Report";
  workbook.title = "Employee Attendance and Work Report";
  workbook.company = REPORT_CONFIG.company;

  workbook.created = new Date();
  workbook.modified = new Date();

  const worksheet = workbook.addWorksheet("Time Base", {
    properties: {
      defaultRowHeight: 22
    },

    views: [
      {
        state: "frozen",
        ySplit: 7,
        showGridLines: false
      }
    ],

    pageSetup: {
      paperSize: 9, // A4
      orientation: "landscape",
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      margins: {
        left: 0.25,
        right: 0.25,
        top: 0.5,
        bottom: 0.5,
        header: 0.2,
        footer: 0.2
      }
    }
  });


  /* -----------------------------------------
     COLUMN WIDTHS
  ----------------------------------------- */

  worksheet.columns = [
    { key: "date", width: 19 },
    { key: "status", width: 30 },
    { key: "remarks", width: 100 }
  ];


  /* -----------------------------------------
     ROW 1: COMPANY HEADING
  ----------------------------------------- */

  worksheet.mergeCells("A1:C1");

  const companyCell = worksheet.getCell("A1");

  companyCell.value = REPORT_CONFIG.company;

  companyCell.font = {
    name: "Calibri",
    size: 15,
    bold: true,
    color: { argb: COLORS.white }
  };

  companyCell.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: COLORS.navy }
  };

  companyCell.alignment = {
    horizontal: "center",
    vertical: "middle"
  };

  worksheet.getRow(1).height = 34;

  setMergedRangeBorder(worksheet, 1, 1, 1, 3);


  /* -----------------------------------------
     EMPLOYEE INFORMATION
  ----------------------------------------- */

  const employeeDetails = [
    ["Employee Name:", REPORT_CONFIG.employeeName],
    ["Designation", REPORT_CONFIG.designation],
    ["Contact No", REPORT_CONFIG.contactNumber],
    ["Current Project/client", REPORT_CONFIG.project],
    [
      "Current Location and Month",
      `${REPORT_CONFIG.location} - ${getReportMonth(rows)} - COMPLETE`
    ]
  ];

  employeeDetails.forEach((item, index) => {
    const rowNumber = index + 2;

    worksheet.mergeCells(
      `B${rowNumber}:C${rowNumber}`
    );

    const labelCell = worksheet.getCell(
      `A${rowNumber}`
    );

    const valueCell = worksheet.getCell(
      `B${rowNumber}`
    );

    labelCell.value = item[0];
    valueCell.value = item[1];

    labelCell.font = {
      name: "Calibri",
      size: 10,
      bold: true,
      color: { argb: COLORS.black }
    };

    valueCell.font = {
      name: "Calibri",
      size: 10,
      bold: false,
      color: { argb: COLORS.black }
    };

    labelCell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: COLORS.lightBlue }
    };

    labelCell.alignment = {
      vertical: "middle",
      horizontal: "left"
    };

    valueCell.alignment = {
      vertical: "middle",
      horizontal: "left",
      wrapText: true,
      indent: 1
    };

    setCellBorder(labelCell);
    setMergedRangeBorder(
      worksheet,
      rowNumber,
      rowNumber,
      2,
      3
    );

    worksheet.getRow(rowNumber).height = 24;
  });


  /* -----------------------------------------
     ROW 7: TABLE HEADINGS
  ----------------------------------------- */

  const headerRow = worksheet.getRow(7);

  headerRow.values = [
    "Date",
    "Status",
    "Remarks"
  ];

  headerRow.height = 28;

  headerRow.eachCell((cell) => {
    cell.font = {
      name: "Calibri",
      size: 11,
      bold: true,
      color: { argb: COLORS.white }
    };

    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: COLORS.navy }
    };

    cell.alignment = {
      horizontal: "center",
      vertical: "middle",
      wrapText: true
    };

    setCellBorder(cell);
  });


  /* -----------------------------------------
     DAILY ATTENDANCE RECORDS
  ----------------------------------------- */

  const sortedRows = [...rows].sort(
    (a, b) =>
      reportDateToDate(a) -
      reportDateToDate(b)
  );

  sortedRows.forEach((record, index) => {
    const rowNumber = index + 8;

    const date = reportDateToDate(record);

    const status = String(
      record.status || "Unknown"
    ).trim();

    const remarks = String(
      record.description || ""
    ).trim();

    const row = worksheet.getRow(rowNumber);

    row.values = [
      date,
      status,
      remarks
    ];

    row.height = calculateRowHeight(remarks);

    // Date cell
    const dateCell = row.getCell(1);

    dateCell.numFmt = "d-mmm-yy";

    dateCell.font = {
      name: "Arial",
      size: 9,
      bold: false,
      color: { argb: COLORS.black }
    };

    dateCell.alignment = {
      horizontal: "center",
      vertical: "middle",
      wrapText: true
    };

    // Status cell
    const statusCell = row.getCell(2);

    statusCell.font = {
      name: "Calibri",
      size: 10,
      bold: false,
      color: { argb: COLORS.black }
    };

    statusCell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: {
        argb: getStatusColor(status)
      }
    };

    statusCell.alignment = {
      horizontal: "center",
      vertical: "middle",
      wrapText: true
    };

    // Remarks cell
    const remarksCell = row.getCell(3);

    remarksCell.font = {
      name: "Calibri",
      size: 10,
      color: { argb: COLORS.black }
    };

    remarksCell.alignment = {
      horizontal: "left",
      vertical: "middle",
      wrapText: true,
      indent: 1
    };

    // Alternate row background for readability
    if (index % 2 === 1) {
      [dateCell, remarksCell].forEach((cell) => {
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: COLORS.lightGray }
        };
      });
    }

    row.eachCell((cell) => {
      setCellBorder(cell);
    });
  });


  /* -----------------------------------------
     EMPLOYEE AND APPROVAL SECTION
  ----------------------------------------- */

  const footerStart = sortedRows.length + 8;
  const footerSecond = footerStart + 1;

  // Employee name and approval
  const employeeFooter = worksheet.getRow(footerStart);

  employeeFooter.values = [
    "Employee Name:",
    REPORT_CONFIG.employeeName,
    REPORT_CONFIG.approvedBy
  ];

  employeeFooter.height = 32;

  // Date and designation
  const dateFooter = worksheet.getRow(footerSecond);

  dateFooter.values = [
    "Date",
    null,
    `Designation - ${REPORT_CONFIG.footerDesignation}`
  ];

  dateFooter.height = 32;

  [employeeFooter, dateFooter].forEach((row) => {
    row.eachCell({ includeEmpty: true }, (cell) => {
      cell.font = {
        name: "Calibri",
        size: 10,
        bold: true,
        color: { argb: COLORS.black }
      };

      cell.alignment = {
        horizontal: "left",
        vertical: "middle",
        wrapText: true
      };

      setCellBorder(cell);
    });
  });

  employeeFooter.getCell(2).alignment = {
    horizontal: "center",
    vertical: "middle",
    wrapText: true
  };

  dateFooter.getCell(2).numFmt = "dd-mmm-yyyy";


  /* -----------------------------------------
     PRINT AND PAGE SETTINGS
  ----------------------------------------- */

  worksheet.pageSetup.printArea =
    `A1:C${footerSecond}`;

  worksheet.pageSetup.horizontalCentered = true;

  worksheet.headerFooter.oddFooter =
    "&COfficial Attendance and Work Report";

  worksheet.autoFilter = {
    from: "A7",
    to: `C${sortedRows.length + 7}`
  };


  /* -----------------------------------------
     DOWNLOAD XLSX FILE
  ----------------------------------------- */

  const buffer = await workbook.xlsx.writeBuffer();

  const blob = new Blob(
    [buffer],
    {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    }
  );

  const url = URL.createObjectURL(blob);

  const anchor = document.createElement("a");

  anchor.href = url;

  const fromLabel = filters.fromDate || "Start";
  const toLabel = filters.toDate || "Latest";
  const statusLabel = filters.status || "All";

  anchor.download =
    `Attendance-Work-Report-${fromLabel}-to-${toLabel}-${statusLabel.replace(/\s+/g, "-")}.xlsx`;

  document.body.appendChild(anchor);

  anchor.click();

  anchor.remove();

  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 2000);
}
