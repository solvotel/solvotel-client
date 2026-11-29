'use client';

import { useAuth } from '@/context';
import { GetDataList } from '@/utils/ApiFunctions';
import { useState, useRef } from 'react';

// mui
import {
  Box,
  Button,
  Breadcrumbs,
  Link,
  Typography,
  TextField,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  TablePagination,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
} from '@mui/material';
import NavigateNextIcon from '@mui/icons-material/NavigateNext';
import PrintIcon from '@mui/icons-material/Print';
import TableViewIcon from '@mui/icons-material/TableView';
import PictureAsPdfIcon from '@mui/icons-material/PictureAsPdf';
import { Loader } from '@/component/common';
import { GetCustomDate, GetTodaysDate } from '@/utils/DateFetcher';
import { useReactToPrint } from 'react-to-print';
import { exportToExcel } from '@/utils/exportToExcel';
import { DueReportPrint } from '@/component/printables/DueReportPrint';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

const formatDateTime = (isoString) => {
  const date = new Date(isoString);

  return date.toLocaleString('en-GB', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
};

const RoomBookingCalculator = (booking) => {
  const payments = booking?.payment_tokens || [];
  const roomTokens = booking?.room_tokens || [];
  const services = booking?.service_tokens || [];
  const foodItems = booking?.food_tokens || [];
  const totalAmount = payments.reduce(
    (sum, p) => sum + (Number(p.amount) || 0),
    0,
  );
  const advancePayment = booking?.advance_payment || null;
  const advanceAmount = advancePayment?.amount || 0;
  const totalRoomAmount = roomTokens.reduce(
    (sum, r) => sum + (parseFloat(r.total_amount) || r.amount || 0),
    0,
  );
  const totalServiceAmount = services.reduce(
    (sum, s) => sum + (parseFloat(s.total_amount) || 0),
    0,
  );
  const totalFoodAmount = foodItems.reduce(
    (sum, f) => sum + (parseFloat(f.total_amount) || 0),
    0,
  );
  const grandTotal = totalRoomAmount + totalServiceAmount + totalFoodAmount;
  const amountPayed = totalAmount + advanceAmount;
  const dueAmount = grandTotal - amountPayed;

  return {
    grandTotal: parseFloat(grandTotal),
    amountPayed: parseFloat(amountPayed),
    dueAmount: parseFloat(dueAmount),
  };
};

const DueReportPage = () => {
  const { auth } = useAuth();
  const todaysDate = GetTodaysDate().dateString;

  // Fetch both room and restaurant invoices

  const roomBookings = GetDataList({
    auth,
    endPoint: 'room-bookings',
  });
  const restaurantInvoices = GetDataList({
    auth,
    endPoint: 'restaurant-invoices',
  });

  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState(todaysDate);
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('All');
  const [filteredData, setFilteredData] = useState([]);
  const [dataToExport, setDataToExport] = useState([]);
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);

  const handleSearch = () => {
    if (!startDate || !endDate) return;

    const start = new Date(startDate);
    const end = new Date(endDate);
    // Normalize to ignore time part
    start.setHours(0, 0, 0, 0);
    end.setHours(23, 59, 59, 999);

    const restructuredRoomData =
      roomBookings?.map((booking) => {
        const { grandTotal, amountPayed, dueAmount } =
          RoomBookingCalculator(booking);
        return {
          documentId: booking.documentId,
          type: 'Room',
          invoice_no: booking.booking_id,
          date: booking.createdAt,
          customer_name: booking.customer.name,
          payable_amount: grandTotal,
          payed: amountPayed,
          due: dueAmount,
        };
      }) || [];

    const restructuredRestaurantData =
      restaurantInvoices?.map((invoice) => ({
        documentId: invoice.documentId,
        type: 'Restaurant',
        invoice_no: invoice.invoice_no,
        date: invoice.createdAt,
        customer_name: invoice.customer_name,
        payable_amount: invoice.payable_amount,
        payed: invoice.payments?.reduce(
          (acc, payment) => acc + (parseFloat(payment.amount) || 0),
          0,
        ),
        due: invoice.due,
      })) || [];

    // Combine all invoices
    const allInvoices = [
      ...(restructuredRoomData || []),
      ...(restructuredRestaurantData || []),
    ];

    const normalizedSearch = searchQuery.trim().toLowerCase();

    // Filter invoices with due amount > 0 and within date range
    const filteredInvoices = allInvoices.filter((inv) => {
      const invoiceDate = new Date(inv.date);
      const hasDue = (inv.due || 0) > 0;
      const inDateRange = invoiceDate >= start && invoiceDate <= end;
      const matchesSearch = normalizedSearch
        ? `${inv.invoice_no || ''} ${inv.customer_name || ''}`
            .toLowerCase()
            .includes(normalizedSearch)
        : true;
      const matchesType = typeFilter === 'All' || inv.type === typeFilter;
      return hasDue && inDateRange && matchesSearch && matchesType;
    });

    // Prepare data for export
    const dataToExport = filteredInvoices.map((row) => ({
      Type: row.type,
      'Invoice No': row.invoice_no,
      'Date/Time': formatDateTime(row.date),
      'Customer Name': row.customer_name || 'N/A',
      'Payable Amount ₹': row.payable_amount,
      'Total Paid ₹': row.payed || 0,
      'Due Amount ₹': row.due || 0,
    }));

    setFilteredData(filteredInvoices);
    setDataToExport(dataToExport);
    setPage(0);
  };

  const handleReset = () => {
    setStartDate('');
    setEndDate(todaysDate);
    setSearchQuery('');
    setTypeFilter('All');
    setFilteredData([]);
    setDataToExport([]);
    setPage(0);
  };

  const paginatedData =
    rowsPerPage === -1
      ? filteredData
      : filteredData.slice(
          page * rowsPerPage,
          page * rowsPerPage + rowsPerPage,
        );

  const handleChangeRowsPerPage = (event) => {
    setRowsPerPage(parseInt(event.target.value, 10));
    setPage(0);
  };

  const componentRef = useRef(null);
  const handlePrint = useReactToPrint({
    contentRef: componentRef,
    documentTitle: 'due-report',
  });

  const handleExport = () => {
    exportToExcel(dataToExport, 'due_report');
  };

  const handleExportPdf = () => {
    const doc = new jsPDF({ orientation: 'landscape' });
    const formatPdfAmount = (amount) =>
      `INR ${Number(amount || 0).toLocaleString('en-IN', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })}`;
    const totalDue = filteredData.reduce(
      (sum, invoice) => sum + (Number(invoice.due) || 0),
      0,
    );

    doc.setFontSize(16);
    doc.text('Due Report', 14, 16);
    doc.setFontSize(10);
    doc.text(
      `Start Date: ${GetCustomDate(startDate) || '-'}    End Date: ${GetCustomDate(endDate) || '-'}`,
      14,
      24,
    );
    doc.text(
      `Total Entries: ${filteredData.length}    Total Due: ${formatPdfAmount(totalDue)}    Room Bookings: ${filteredData.filter((invoice) => invoice.type === 'Room').length}    Restaurant Invoices: ${filteredData.filter((invoice) => invoice.type === 'Restaurant').length}`,
      14,
      31,
    );

    autoTable(doc, {
      startY: 38,
      head: [
        [
          'Type',
          'Invoice No',
          'Date/Time',
          'Customer Name',
          'Payable Amount',
          'Paid Amount',
          'Due Amount',
        ],
      ],
      body: filteredData.map((invoice) => [
        invoice.type,
        invoice.invoice_no || '-',
        formatDateTime(invoice.date),
        invoice.customer_name || 'N/A',
        formatPdfAmount(invoice.payable_amount),
        formatPdfAmount(invoice.payed),
        formatPdfAmount(invoice.due),
      ]),
      styles: { fontSize: 9, cellPadding: 2 },
      headStyles: { fillColor: [55, 71, 79] },
      margin: { top: 38, right: 14, bottom: 16, left: 14 },
      didDrawPage: () => {
        doc.setFontSize(8);
        doc.text(
          `Page ${doc.getNumberOfPages()}`,
          doc.internal.pageSize.getWidth() - 14,
          doc.internal.pageSize.getHeight() - 8,
          { align: 'right' },
        );
      },
    });

    doc.save('due_report.pdf');
  };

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
          <Typography color="text.primary">Due Report</Typography>
        </Breadcrumbs>
      </Box>
      {!roomBookings || !restaurantInvoices ? (
        <Loader />
      ) : (
        <>
          <Box p={3}>
            {/* Header Section */}
            <Box
              sx={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <Box
                display="flex"
                alignItems="center"
                mb={2}
                flexWrap="wrap"
                gap={1}
              >
                <TextField
                  size="small"
                  label="Customer / Invoice"
                  variant="outlined"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search by customer or invoice"
                  sx={{ mr: 1, minWidth: 240 }}
                />
                <TextField
                  size="small"
                  label="Start Date"
                  variant="outlined"
                  type="date"
                  InputLabelProps={{ shrink: true }}
                  inputProps={{ max: todaysDate }}
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  sx={{ mr: 1 }}
                />
                <TextField
                  size="small"
                  label="End Date"
                  variant="outlined"
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  sx={{ mr: 1 }}
                  InputLabelProps={{ shrink: true }}
                  inputProps={{ max: todaysDate }}
                />
                <FormControl size="small" sx={{ minWidth: 150 }}>
                  <InputLabel id="due-report-type-label">Type</InputLabel>
                  <Select
                    labelId="due-report-type-label"
                    value={typeFilter}
                    label="Type"
                    onChange={(event) => setTypeFilter(event.target.value)}
                  >
                    <MenuItem value="All">All Types</MenuItem>
                    <MenuItem value="Room">Room</MenuItem>
                    <MenuItem value="Restaurant">Restaurant</MenuItem>
                  </Select>
                </FormControl>
                <Button
                  variant="contained"
                  color="primary"
                  onClick={handleSearch}
                  sx={{ mr: 1 }}
                >
                  Search
                </Button>
                <Button
                  variant="outlined"
                  color="secondary"
                  onClick={handleReset}
                >
                  Reset
                </Button>
              </Box>
              <Box>
                <Button
                  variant="contained"
                  color="warning"
                  startIcon={<PrintIcon />}
                  disabled={filteredData.length === 0}
                  onClick={handlePrint}
                  sx={{ mr: 1 }}
                >
                  Print
                </Button>
                <Button
                  onClick={handleExport}
                  disabled={filteredData.length === 0}
                  variant="contained"
                  color="success"
                  startIcon={<TableViewIcon />}
                >
                  Export
                </Button>
                <Button
                  onClick={handleExportPdf}
                  disabled={filteredData.length === 0}
                  variant="contained"
                  color="error"
                  startIcon={<PictureAsPdfIcon />}
                  sx={{ ml: 1 }}
                >
                  Download
                </Button>
              </Box>
            </Box>

            {/* Summary Stats */}
            {filteredData.length > 0 && (
              <Box mb={2} p={2} bgcolor="grey.50" borderRadius={1}>
                <Typography variant="h6" gutterBottom>
                  Summary
                </Typography>
                <Box display="flex" gap={3}>
                  <Typography>
                    <strong>Total Entries:</strong> {filteredData.length}
                  </Typography>
                  <Typography>
                    <strong>Total Due:</strong> ₹
                    {filteredData
                      .reduce((sum, inv) => sum + (inv.due || 0), 0)
                      .toFixed(2)}
                  </Typography>
                  <Typography>
                    <strong>Room Due:</strong> ₹
                    {filteredData
                      .filter((inv) => inv.type === 'Room')
                      .reduce((sum, inv) => sum + (Number(inv.due) || 0), 0)
                      .toFixed(2)}
                  </Typography>
                  <Typography>
                    <strong>Restaurant Due:</strong> ₹
                    {filteredData
                      .filter((inv) => inv.type === 'Restaurant')
                      .reduce((sum, inv) => sum + (Number(inv.due) || 0), 0)
                      .toFixed(2)}
                  </Typography>
                  <Typography>
                    <strong>Room Bookings:</strong>{' '}
                    {filteredData.filter((inv) => inv.type === 'Room').length}
                  </Typography>
                  <Typography>
                    <strong>Restaurant Invoices:</strong>{' '}
                    {
                      filteredData.filter((inv) => inv.type === 'Restaurant')
                        .length
                    }
                  </Typography>
                </Box>
              </Box>
            )}

            {/* Data Table */}
            <TableContainer component={Paper} sx={{ borderRadius: 2 }}>
              <Table>
                <TableHead>
                  <TableRow sx={{ backgroundColor: 'grey.100' }}>
                    {[
                      'Type',
                      'Invoice No',
                      'Date/Time',
                      'Customer Name',
                      'Payable ₹',
                      ' Paid ₹',
                      'Due ₹',
                    ].map((item, index) => (
                      <TableCell key={index} sx={{ fontWeight: 'bold' }}>
                        {item}
                      </TableCell>
                    ))}
                  </TableRow>
                </TableHead>
                <TableBody>
                  {paginatedData.map((row) => (
                    <TableRow key={row.documentId}>
                      <TableCell>
                        <Typography
                          variant="body2"
                          sx={{
                            bgcolor:
                              row.type === 'Room'
                                ? 'primary.main'
                                : 'secondary.main',
                            color: 'white',
                            px: 1,
                            py: 0.5,
                            borderRadius: 1,
                            display: 'inline-block',
                          }}
                        >
                          {row.type}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Link
                          href={
                            row.type === 'Room'
                              ? `/front-office/room-booking/${row.documentId}`
                              : `/restaurant/invoices/${row.documentId}`
                          }
                          style={{ textDecoration: 'none' }}
                        >
                          {row.invoice_no}
                        </Link>
                      </TableCell>
                      <TableCell>{formatDateTime(row.date)}</TableCell>
                      <TableCell>{row.customer_name || 'N/A'}</TableCell>

                      <TableCell>{row.payable_amount}</TableCell>
                      <TableCell>{row.payed || '0.00'}</TableCell>
                      <TableCell>
                        <Typography color="error" fontWeight="bold">
                          {row.due || 0}
                        </Typography>
                      </TableCell>
                    </TableRow>
                  ))}
                  {filteredData?.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={12} align="center">
                        No due invoices found for the selected date range
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
              <TablePagination
                component="div"
                count={filteredData.length}
                page={page}
                rowsPerPage={rowsPerPage}
                rowsPerPageOptions={[5, 10, 25, { label: 'All', value: -1 }]}
                onPageChange={(event, newPage) => setPage(newPage)}
                onRowsPerPageChange={handleChangeRowsPerPage}
              />
            </TableContainer>
          </Box>
          <Box sx={{ display: 'none' }}>
            <DueReportPrint
              filteredData={filteredData}
              ref={componentRef}
              startDate={startDate}
              endDate={endDate}
            />
          </Box>
        </>
      )}
    </>
  );
};

export default DueReportPage;
