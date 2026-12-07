'use client';

import { useAuth } from '@/context';
import { GetDataList, GetSingleData } from '@/utils/ApiFunctions';
import { useRef, useState } from 'react';
import {
  Box,
  Breadcrumbs,
  Button,
  FormControl,
  InputLabel,
  Link,
  MenuItem,
  Paper,
  Select,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import NavigateNextIcon from '@mui/icons-material/NavigateNext';
import PrintIcon from '@mui/icons-material/Print';
import TableViewIcon from '@mui/icons-material/TableView';
import PictureAsPdfIcon from '@mui/icons-material/PictureAsPdf';
import { Loader } from '@/component/common';
import { GetCustomDate, GetTodaysDate } from '@/utils/DateFetcher';
import { useReactToPrint } from 'react-to-print';
import { exportToExcel } from '@/utils/exportToExcel';
import { AccountSummaryPrint } from '@/component/printables/AccountSummaryPrint';
import { ErrorToast } from '@/utils/GenerateToast';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

const loadPdfFont = async () => {
  const response = await fetch('/fonts/NotoSans-Regular.ttf');
  if (!response.ok) {
    throw new Error(`Failed to load PDF font: ${response.status}`);
  }

  const bytes = new Uint8Array(await response.arrayBuffer());
  let binary = '';
  for (let offset = 0; offset < bytes.length; offset += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
  }
  return btoa(binary);
};

const formatAmount = (value) =>
  `₹ ${Number(value || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const formatDateTime = (value, timeZone = 'Asia/Kolkata') => {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '-';
  return date
    .toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
      timeZone,
    })
    .replace(',', '');
};

const formatPaymentMode = (transaction) =>
  `${transaction.mop || 'N/A'}${transaction.remarks ? `: ${transaction.remarks}` : ''}`;

const AccountSummaryPage = () => {
  const { auth } = useAuth();
  const todaysDate = GetTodaysDate().dateString;
  const hotel = GetSingleData({
    auth,
    endPoint: 'hotels',
    id: auth?.user?.hotel_id,
  });

  const roomBookings = GetDataList({ auth, endPoint: 'room-bookings' });
  const restaurantInvoices = GetDataList({
    auth,
    endPoint: 'restaurant-invoices',
  });
  const roomInvoices = GetDataList({ auth, endPoint: 'room-invoices' });
  const incomes = GetDataList({ auth, endPoint: 'incomes' });
  const expenses = GetDataList({ auth, endPoint: 'expenses' });
  const paymentMethods = GetDataList({ auth, endPoint: 'payment-methods' });

  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState(todaysDate);
  const [filteredData, setFilteredData] = useState([]);
  const [selectedMop, setSelectedMop] = useState('All');

  const handleSearch = () => {
    if (!startDate || !endDate) return;

    const start = new Date(startDate);
    const end = new Date(endDate);
    start.setHours(0, 0, 0, 0);
    end.setHours(23, 59, 59, 999);

    const transactions = [];
    const addTransaction = ({
      date,
      type,
      documentId,
      uid,
      description,
      mop,
      amount,
      customerName,
      remarks,
    }) => {
      const transactionDate = new Date(date);
      if (
        !date ||
        Number.isNaN(transactionDate.getTime()) ||
        transactionDate < start ||
        transactionDate > end
      ) {
        return;
      }

      const value = Number(amount) || 0;
      const isExpense = type === 'Expense';
      transactions.push({
        transactionId: `${type}-${documentId || uid || 'entry'}-${transactions.length}`,
        documentId,
        uid,
        type,
        description,
        customer_name: customerName || 'N/A',
        time_stamp: transactionDate.toISOString(),
        mop: mop || 'N/A',
        remarks: remarks || '',
        credit: isExpense ? value : 0,
        debit: isExpense ? 0 : value,
      });
    };

    roomBookings?.forEach((booking) => {
      const roomInvoice = roomInvoices?.find(
        (invoice) => invoice.room_booking?.documentId === booking.documentId,
      );
      const roomInvoiceNumber =
        roomInvoice?.invoice_no || booking.booking_id || 'N/A';

      booking.payment_tokens?.forEach((payment) => {
        addTransaction({
          date: payment.date,
          type: 'Room',
          documentId: booking.documentId,
          uid: booking.booking_id,
          description: `Room Sales ${roomInvoiceNumber}`,
          mop: payment.mode,
          amount: payment.amount,
          customerName: booking.customer?.name,
          remarks: payment.remark,
        });
      });

      const advancePayments = Array.isArray(booking.advance_payment)
        ? booking.advance_payment
        : booking.advance_payment
          ? [booking.advance_payment]
          : [];

      advancePayments.forEach((payment) => {
        addTransaction({
          date: payment?.date,
          type: 'Room',
          documentId: booking.documentId,
          uid: booking.booking_id,
          description: `Room Advance ${booking.booking_id || 'N/A'}`,
          mop: payment?.mode,
          amount: payment?.amount,
          customerName: booking.customer?.name,
          remarks: payment?.remark,
        });
      });
    });

    restaurantInvoices?.forEach((invoice) => {
      invoice.payments?.forEach((payment) => {
        addTransaction({
          date: payment.time_stamp,
          type: 'Restaurant',
          documentId: invoice.documentId,
          uid: invoice.invoice_no,
          description: `Restaurant Sales ${invoice.invoice_no || 'N/A'}`,
          mop: payment.mop,
          amount: payment.amount,
          customerName: invoice.customer_name,
          remarks: payment.remark,
        });
      });
    });

    incomes?.forEach((income) => {
      addTransaction({
        date: income.date,
        type: 'Income',
        documentId: income.documentId,
        uid: income.id,
        description: `Income: ${income.title || 'Other income'}`,
        mop: income.mop,
        amount: income.amount,
      });
    });

    expenses?.forEach((expense) => {
      addTransaction({
        date: expense.date,
        type: 'Expense',
        documentId: expense.documentId,
        uid: expense.id,
        description: `Expense: ${expense.title || 'Expense'}`,
        mop: expense.mop,
        amount: expense.amount,
      });
    });

    transactions.sort(
      (first, second) =>
        new Date(second.time_stamp) - new Date(first.time_stamp),
    );
    setFilteredData(transactions);
  };

  const displayData =
    selectedMop === 'All'
      ? filteredData
      : filteredData.filter((transaction) => transaction.mop === selectedMop);

  const stats = displayData.reduce(
    (summary, transaction) => {
      const mode = transaction.mop || 'N/A';
      const credit = Number(transaction.credit) || 0;
      const debit = Number(transaction.debit) || 0;
      summary.credit += credit;
      summary.debit += debit;
      if (!summary.paymentModes[mode]) {
        summary.paymentModes[mode] = { credit: 0, debit: 0 };
      }
      summary.paymentModes[mode].credit += credit;
      summary.paymentModes[mode].debit += debit;
      return summary;
    },
    { credit: 0, debit: 0, paymentModes: {} },
  );
  const availableBalance = stats.debit - stats.credit;
  const hotelName = hotel?.hotel_name || 'Hotel';

  const mopOptions = [
    ...new Set([
      ...(paymentMethods || []).map((method) => method.name).filter(Boolean),
      ...filteredData
        .map((transaction) => transaction.mop)
        .filter((mop) => mop !== 'N/A'),
    ]),
  ];

  const exportData = displayData.map((transaction) => ({
    'Date / Time': formatDateTime(transaction.time_stamp),
    Description: transaction.description,
    'Payment Mode / Remarks': formatPaymentMode(transaction),
    'Debit (₹)': transaction.debit ? formatAmount(transaction.debit) : '',
    'Credit (₹)': transaction.credit ? formatAmount(transaction.credit) : '',
  }));

  const componentRef = useRef(null);
  const handlePrint = useReactToPrint({
    contentRef: componentRef,
    documentTitle: 'account-summary-ledger-statement',
  });

  const handleExport = () => {
    exportToExcel(exportData, 'account_summary_ledger_statement');
  };

  const handleExportPdf = async () => {
    const doc = new jsPDF({ orientation: 'landscape' });
    try {
      const fontData = await loadPdfFont();
      doc.addFileToVFS('NotoSans-Regular.ttf', fontData);
      doc.addFont('NotoSans-Regular.ttf', 'NotoSans', 'normal');
    } catch (error) {
      console.error('Failed to load the PDF font for account summary', error);
      ErrorToast('Unable to generate the PDF. Please try again.');
      return;
    }

    const reportPeriod = `${GetCustomDate(startDate) || '-'} – ${GetCustomDate(endDate) || '-'}`;
    const accountType =
      selectedMop === 'All' ? 'All payment modes' : selectedMop;

    doc.setTextColor(20, 47, 80);
    doc.setFontSize(18);
    doc.text('ACCOUNT SUMMARY', 14, 16);
    doc.setFontSize(10);
    doc.text('LEDGER STATEMENT / PAYMENT ACTIVITY', 14, 23);
    doc.text(`${hotelName}  |  FINANCE & ACCOUNTS`, 283, 18, {
      align: 'right',
    });

    autoTable(doc, {
      startY: 29,
      head: [['ACCOUNT NAME', 'REPORT PERIOD', 'ACCOUNT TYPE', 'GENERATED ON']],
      body: [
        [
          'Main Account / Cashier Account',
          reportPeriod,
          accountType,
          formatDateTime(new Date()),
        ],
      ],
      headStyles: { fillColor: [20, 47, 80] },
      styles: { fontSize: 8, cellPadding: 2 },
    });

    let startY = doc.lastAutoTable.finalY + 7;
    autoTable(doc, {
      startY,
      head: [['METRIC', 'DETAILS', 'AMOUNT (INR)']],
      body: [
        [
          'TOTAL DEBIT',
          'Room, restaurant, and income entries',
          formatAmount(stats.debit),
        ],
        [
          'TOTAL CREDIT',
          'Expenses recorded in selected period',
          formatAmount(stats.credit),
        ],
        [
          'AVAILABLE BALANCE',
          'Total debit − total credit',
          formatAmount(availableBalance),
        ],
      ],
      headStyles: { fillColor: [20, 47, 80] },
      styles: { fontSize: 8, cellPadding: 2 },
      columnStyles: { 2: { font: 'NotoSans', fontStyle: 'normal' } },
      didParseCell: (data) => {
        if (
          data.section === 'body' &&
          data.row.index === 0 &&
          data.column.index === 2
        ) {
          data.cell.styles.textColor = [33, 128, 77];
        }
        if (
          data.section === 'body' &&
          data.row.index === 1 &&
          data.column.index === 2
        ) {
          data.cell.styles.textColor = [180, 35, 47];
        }
      },
    });

    startY = doc.lastAutoTable.finalY + 7;
    const paymentModeRows = Object.entries(stats.paymentModes).map(
      ([mode, amounts]) => [
        mode,
        formatAmount(amounts.debit),
        formatAmount(amounts.credit),
        formatAmount(amounts.debit - amounts.credit),
      ],
    );
    paymentModeRows.push([
      'TOTAL',
      formatAmount(stats.debit),
      formatAmount(stats.credit),
      formatAmount(availableBalance),
    ]);

    autoTable(doc, {
      startY,
      head: [
        [
          'PAYMENT MODE',
          'DEBIT (INR)',
          'CREDIT (INR)',
          'AVAILABLE BALANCE (INR)',
        ],
      ],
      body: paymentModeRows,
      headStyles: { fillColor: [20, 47, 80] },
      styles: { fontSize: 8, cellPadding: 2 },
      columnStyles: {
        1: { font: 'NotoSans', fontStyle: 'normal' },
        2: { font: 'NotoSans', fontStyle: 'normal' },
        3: { font: 'NotoSans', fontStyle: 'normal' },
      },
      didParseCell: (data) => {
        if (data.section === 'body' && data.column.index === 1) {
          data.cell.styles.textColor = [33, 128, 77];
        }
        if (data.section === 'body' && data.column.index === 2) {
          data.cell.styles.textColor = [180, 35, 47];
        }
      },
    });

    startY = doc.lastAutoTable.finalY + 7;
    autoTable(doc, {
      startY,
      head: [
        [
          'DATE / TIME',
          'DESCRIPTION',
          'MODE / REMARKS',
          'DEBIT (INR)',
          'CREDIT (INR)',
        ],
      ],
      body: displayData.map((transaction) => [
        formatDateTime(transaction.time_stamp),
        transaction.description,
        formatPaymentMode(transaction),
        transaction.debit ? formatAmount(transaction.debit) : '-',
        transaction.credit ? formatAmount(transaction.credit) : '-',
      ]),
      headStyles: { fillColor: [20, 47, 80] },
      styles: { fontSize: 8, cellPadding: 2, overflow: 'linebreak' },
      columnStyles: {
        3: { font: 'NotoSans', fontStyle: 'normal' },
        4: { font: 'NotoSans', fontStyle: 'normal' },
      },
      didParseCell: (data) => {
        if (
          data.section === 'body' &&
          data.column.index === 3 &&
          data.cell.raw !== '-'
        ) {
          data.cell.styles.textColor = [33, 128, 77];
        }
        if (
          data.section === 'body' &&
          data.column.index === 4 &&
          data.cell.raw !== '-'
        ) {
          data.cell.styles.textColor = [180, 35, 47];
        }
      },
      didDrawPage: () => {
        doc.setFontSize(8);
        doc.setTextColor(20, 47, 80);
        doc.text(
          `Page ${doc.getNumberOfPages()}`,
          doc.internal.pageSize.getWidth() - 14,
          doc.internal.pageSize.getHeight() - 8,
          { align: 'right' },
        );
      },
    });
    doc.save('account_summary_ledger_statement.pdf');
  };

  const getTransactionHref = (transaction) => {
    const paths = {
      Room: '/front-office/room-booking',
      Restaurant: '/restaurant/invoices',
      Income: '/incomes',
      Expense: '/expenses',
    };
    return transaction.documentId
      ? `${paths[transaction.type]}/${transaction.documentId}`
      : undefined;
  };

  const headerCellSx = {
    backgroundColor: '#142f50',
    color: '#fff',
    fontWeight: 700,
    whiteSpace: 'nowrap',
  };

  if (
    !roomBookings ||
    !restaurantInvoices ||
    !roomInvoices ||
    !incomes ||
    !expenses ||
    !paymentMethods ||
    !hotel
  ) {
    return <Loader />;
  }

  return (
    <>
      <Box sx={{ px: 3, py: 2, backgroundColor: '#efefef' }}>
        <Breadcrumbs
          separator={<NavigateNextIcon fontSize="small" />}
          aria-label="breadcrumb"
        >
          <Link underline="hover" color="inherit" href="/dashboard">
            Dashboard
          </Link>
          <Typography color="text.primary">Account Summary</Typography>
        </Breadcrumbs>
      </Box>

      <Box p={{ xs: 2, md: 3 }}>
        <Box
          sx={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            borderBottom: '3px solid #142f50',
            pb: 2,
            mb: 2,
          }}
        >
          <Box>
            <Typography variant="h4" fontWeight={800} color="#142f50">
              ACCOUNT SUMMARY
            </Typography>
            <Typography
              variant="subtitle1"
              fontWeight={700}
              color="text.secondary"
            >
              LEDGER STATEMENT / PAYMENT ACTIVITY
            </Typography>
          </Box>
          <Box sx={{ textAlign: 'right' }}>
            <Typography variant="h6" fontWeight={800} color="#142f50">
              {hotelName}
            </Typography>
            <Typography
              variant="subtitle2"
              fontWeight={700}
              color="text.secondary"
            >
              FINANCE &amp; ACCOUNTS
            </Typography>
          </Box>
        </Box>
        <Paper
          variant="outlined"
          sx={{
            p: 2,
            mb: 2,
            display: 'flex',
            alignItems: 'center',
            gap: 1.5,
            flexWrap: 'wrap',
          }}
        >
          <TextField
            size="small"
            label="Start Date"
            type="date"
            value={startDate}
            onChange={(event) => setStartDate(event.target.value)}
            InputLabelProps={{ shrink: true }}
            inputProps={{ max: todaysDate }}
          />
          <TextField
            size="small"
            label="End Date"
            type="date"
            value={endDate}
            onChange={(event) => setEndDate(event.target.value)}
            InputLabelProps={{ shrink: true }}
            inputProps={{ max: todaysDate }}
          />
          <FormControl size="small" sx={{ minWidth: 190 }}>
            <InputLabel id="account-summary-mop-label">Payment Mode</InputLabel>
            <Select
              labelId="account-summary-mop-label"
              value={selectedMop}
              label="Payment Mode"
              onChange={(event) => setSelectedMop(event.target.value)}
            >
              <MenuItem value="All">All payment modes</MenuItem>
              {mopOptions.map((mode) => (
                <MenuItem key={mode} value={mode}>
                  {mode}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
          <Button variant="contained" onClick={handleSearch}>
            Search
          </Button>
          <Box sx={{ flex: 1 }} />
          <Button
            variant="contained"
            color="warning"
            startIcon={<PrintIcon />}
            disabled={!displayData.length}
            onClick={handlePrint}
          >
            Print
          </Button>
          <Button
            variant="contained"
            color="success"
            startIcon={<TableViewIcon />}
            disabled={!displayData.length}
            onClick={handleExport}
          >
            Export
          </Button>
          <Button
            variant="contained"
            color="error"
            startIcon={<PictureAsPdfIcon />}
            disabled={!displayData.length}
            onClick={handleExportPdf}
          >
            Download PDF
          </Button>
        </Paper>
        <Paper variant="outlined" sx={{ mb: 2, overflowX: 'auto' }}>
          <Table size="small">
            <TableHead>
              <TableRow>
                {[
                  'ACCOUNT NAME',
                  'REPORT PERIOD',
                  'ACCOUNT TYPE',
                  'GENERATED ON',
                ].map((label) => (
                  <TableCell key={label} sx={headerCellSx}>
                    {label}
                  </TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              <TableRow>
                <TableCell>Main Account / Cashier Account</TableCell>
                <TableCell>
                  {GetCustomDate(startDate) || 'Select dates'} –{' '}
                  {GetCustomDate(endDate) || '-'}
                </TableCell>
                <TableCell>
                  {selectedMop === 'All' ? 'All payment modes' : selectedMop}
                </TableCell>
                <TableCell>{formatDateTime(new Date())}</TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </Paper>

        <Typography variant="h6" fontWeight={800} color="#142f50" mb={1}>
          ACCOUNT TOTALS OVERVIEW
        </Typography>
        <TableContainer component={Paper} variant="outlined" sx={{ mb: 2 }}>
          <Table>
            <TableHead>
              <TableRow>
                {['METRIC', 'DETAILS', 'AMOUNT (₹)'].map((label) => (
                  <TableCell key={label} sx={headerCellSx}>
                    {label}
                  </TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              <TableRow>
                <TableCell sx={{ fontWeight: 700 }}>TOTAL DEBIT</TableCell>
                <TableCell>Room, restaurant, and income entries</TableCell>
                <TableCell
                  align="right"
                  sx={{ color: '#21804d', fontWeight: 700 }}
                >
                  {formatAmount(stats.debit)}
                </TableCell>
              </TableRow>
              <TableRow>
                <TableCell sx={{ fontWeight: 700 }}>TOTAL CREDIT</TableCell>
                <TableCell>Expenses recorded in selected period</TableCell>
                <TableCell
                  align="right"
                  sx={{ color: '#b4232f', fontWeight: 700 }}
                >
                  {formatAmount(stats.credit)}
                </TableCell>
              </TableRow>
              <TableRow sx={{ backgroundColor: '#e2e8f0' }}>
                <TableCell sx={{ fontWeight: 700 }}>
                  AVAILABLE BALANCE
                </TableCell>
                <TableCell sx={{ fontWeight: 700 }}>
                  Total debit − total credit
                </TableCell>
                <TableCell align="right" sx={{ fontWeight: 700 }}>
                  {formatAmount(availableBalance)}
                </TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </TableContainer>

        <Typography variant="h6" fontWeight={800} color="#142f50" mb={1}>
          PAYMENT MODE SUMMARY
        </Typography>
        <TableContainer component={Paper} variant="outlined" sx={{ mb: 2 }}>
          <Table>
            <TableHead>
              <TableRow>
                {[
                  'PAYMENT MODE',
                  'DEBIT (₹)',
                  'CREDIT (₹)',
                  'AVAILABLE BALANCE (₹)',
                ].map((label, index) => (
                  <TableCell
                    key={label}
                    align={index ? 'right' : 'left'}
                    sx={headerCellSx}
                  >
                    {label}
                  </TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {Object.entries(stats.paymentModes).map(([mode, amounts]) => (
                <TableRow key={mode}>
                  <TableCell>{mode}</TableCell>
                  <TableCell align="right" sx={{ color: '#21804d' }}>
                    {formatAmount(amounts.debit)}
                  </TableCell>
                  <TableCell align="right" sx={{ color: '#b4232f' }}>
                    {formatAmount(amounts.credit)}
                  </TableCell>
                  <TableCell align="right">
                    {formatAmount(amounts.debit - amounts.credit)}
                  </TableCell>
                </TableRow>
              ))}
              <TableRow sx={{ backgroundColor: '#e2e8f0' }}>
                <TableCell sx={{ fontWeight: 700 }}>TOTAL</TableCell>
                <TableCell
                  align="right"
                  sx={{ color: '#21804d', fontWeight: 700 }}
                >
                  {formatAmount(stats.debit)}
                </TableCell>
                <TableCell
                  align="right"
                  sx={{ color: '#b4232f', fontWeight: 700 }}
                >
                  {formatAmount(stats.credit)}
                </TableCell>
                <TableCell align="right" sx={{ fontWeight: 700 }}>
                  {formatAmount(availableBalance)}
                </TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </TableContainer>

        <Typography variant="h6" fontWeight={800} color="#142f50" mb={1}>
          TRANSACTION DETAILS
        </Typography>
        <TableContainer component={Paper} variant="outlined">
          <Table>
            <TableHead>
              <TableRow>
                {[
                  'DATE / TIME',
                  'DESCRIPTION',
                  'MODE / REMARKS',
                  'DEBIT (₹)',
                  'CREDIT (₹)',
                ].map((label, index) => (
                  <TableCell
                    key={label}
                    align={index > 2 ? 'right' : 'left'}
                    sx={headerCellSx}
                  >
                    {label}
                  </TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {displayData.map((transaction) => {
                const href = getTransactionHref(transaction);
                return (
                  <TableRow key={transaction.transactionId}>
                    <TableCell sx={{ whiteSpace: 'nowrap' }}>
                      {formatDateTime(transaction.time_stamp)}
                    </TableCell>
                    <TableCell>
                      {href ? (
                        <Link href={href} underline="hover" color="inherit">
                          {transaction.description}
                        </Link>
                      ) : (
                        transaction.description
                      )}
                    </TableCell>
                    <TableCell>{formatPaymentMode(transaction)}</TableCell>
                    <TableCell
                      align="right"
                      sx={{ color: '#21804d', fontWeight: 600 }}
                    >
                      {transaction.debit
                        ? formatAmount(transaction.debit)
                        : '-'}
                    </TableCell>
                    <TableCell
                      align="right"
                      sx={{ color: '#b4232f', fontWeight: 600 }}
                    >
                      {transaction.credit
                        ? formatAmount(transaction.credit)
                        : '-'}
                    </TableCell>
                  </TableRow>
                );
              })}
              {!displayData.length && (
                <TableRow>
                  <TableCell colSpan={5} align="center" sx={{ py: 4 }}>
                    No ledger entries found for the selected period and payment
                    mode.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </TableContainer>

        <Box
          sx={{
            mt: 2,
            p: 2,
            borderLeft: '4px solid #142f50',
            backgroundColor: '#f8fafc',
          }}
        >
          <Typography fontWeight={700}>LEDGER KEY</Typography>
          <Typography>
            <strong>Debit</strong> = room, restaurant, and income entries
          </Typography>
          <Typography>
            <strong>Credit</strong> = expenses
          </Typography>
          <Typography>
            <strong>Available balance</strong> = total debit − total credit
          </Typography>
        </Box>
      </Box>

      <Box sx={{ display: 'none' }}>
        <AccountSummaryPrint
          filteredData={displayData}
          ref={componentRef}
          startDate={startDate}
          endDate={endDate}
          selectedMop={selectedMop}
          hotelName={hotelName}
        />
      </Box>
    </>
  );
};

export default AccountSummaryPage;
