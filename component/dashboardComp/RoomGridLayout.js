'use client';

import React, { useMemo, useState } from 'react';
import {
  Accordion,
  AccordionSummary,
  AccordionDetails,
  Typography,
  Grid,
  Box,
  Chip,
  Paper,
  Button,
  TextField,
} from '@mui/material';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import { motion } from 'framer-motion';
import { GetTodaysDate, isDateInRange, toDateKey } from '@/utils/DateFetcher';
import AddIcon from '@mui/icons-material/Add';
import Link from 'next/link';

const RoomGridLayout = ({
  bookings,
  rooms,
  permissions,
  hasAllAccess,
  access,
}) => {
  const todaysDate = GetTodaysDate().dateString;
  const canNavigateToBookings = hasAllAccess || access?.includes('frontoffice');
  const canCreateBooking = canNavigateToBookings && permissions.canCreate;
  const [expandedIndex, setExpandedIndex] = useState(0);
  const [startDate, setStartDate] = useState(todaysDate);

  const handleAccordionChange = (index) => (event, isExpanded) => {
    setExpandedIndex(isExpanded ? index : false);
  };

  // 🔹 Helper: Format date as "14-Oct-25 (Tue)"
  const formatDate = (date) =>
    date.toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: '2-digit',
      weekday: 'short',
    });

  // 🔹 Generate 7 days from today
  const next7Days = useMemo(() => {
    const today = new Date(startDate);
    return Array.from({ length: 7 }, (_, i) => {
      const date = new Date(today);
      date.setDate(today.getDate() + i);
      return date;
    });
  }, [startDate]);

  const handlePrev = () => {
    const prev = new Date(startDate);
    prev.setDate(prev.getDate() - 7);
    setStartDate(prev.toISOString().split('T')[0]);
  };

  const handleNext = () => {
    const next = new Date(startDate);
    next.setDate(next.getDate() + 7);
    setStartDate(next.toISOString().split('T')[0]);
  };

  // 🔹 For each date, compute filtered data based on room_tokens
  const getDayWiseData = (selectedDate) => {
    const checkedInRooms = [];
    const blockedRooms = [];
    const confirmedRooms = [];
    const occupiedRoomNos = new Set();

    bookings?.forEach((bk) => {
      // Process room_tokens instead of rooms array
      bk.room_tokens?.forEach((token) => {
        const tokenInDate = token.in_date;
        const tokenOutDate = token.out_date;

        // Check if this specific token applies to the selected date
        const tokenAppliesToDate = isDateInRange(
          selectedDate,
          tokenInDate,
          tokenOutDate,
        );

        if (!tokenAppliesToDate) return;
        const isCheckoutDate =
          toDateKey(selectedDate) === toDateKey(tokenOutDate);

        const roomInfo = rooms.find((r) => r.room_no === token.room);
        const roomData = {
          room_no: token.room,
          category: roomInfo?.category?.name || 'Uncategorized',
          bookingId: bk.documentId,
          in_date: token.in_date,
          out_date: token.out_date,
        };

        // 🟢 Checked-in
        if (
          bk.booking_status !== 'Cancelled' &&
          bk.booking_status !== 'Blocked' &&
          token.checked_in === true &&
          token.checked_out !== true &&
          !isCheckoutDate
        ) {
          checkedInRooms.push(roomData);
          occupiedRoomNos.add(token.room);
        }
        // 🟡 Confirmed (not checked-in yet)
        else if (
          bk.booking_status === 'Confirmed' &&
          token.checked_in !== true &&
          token.checked_out !== true &&
          !isCheckoutDate
        ) {
          confirmedRooms.push(roomData);
          occupiedRoomNos.add(token.room);
        }
        // 🔴 Blocked
        else if (bk.booking_status === 'Blocked') {
          blockedRooms.push(roomData);
          occupiedRoomNos.add(token.room);
        }
      });
    });

    // 🔹 Available rooms
    const availableRooms = rooms
      ?.filter((room) => !occupiedRoomNos.has(room.room_no))
      .map((room) => ({
        room_no: room.room_no,
        category: room.category?.name || 'Uncategorized',
      }));

    const groupByCategory = (roomArray) => {
      const grouped = {};
      roomArray?.forEach((room) => {
        const cat = room.category || 'Uncategorized';
        if (!grouped[cat]) grouped[cat] = [];
        grouped[cat].push({
          room_no: room.room_no,
          bookingId: room.bookingId || null,
        });
      });
      return grouped;
    };

    return {
      availableGrouped: groupByCategory(availableRooms),
      checkedInGrouped: groupByCategory(checkedInRooms),
      confirmedGrouped: groupByCategory(confirmedRooms),
      blockedGrouped: groupByCategory(blockedRooms),
    };
  };

  return (
    <Box p={3}>
      <Box
        sx={{
          mb: 1,
          display: 'flex',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 1,
        }}
      >
        <Box>
          <Button variant="contained" sx={{ minWidth: 0 }} onClick={handlePrev}>
            <ChevronLeftIcon />
          </Button>
          <TextField
            size="small"
            label="📅 Select Date"
            type="date"
            InputLabelProps={{ shrink: true }}
            sx={{ mx: 1 }}
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
          />
          <Button variant="contained" sx={{ minWidth: 0 }} onClick={handleNext}>
            <ChevronRightIcon />
          </Button>
        </Box>

        <Button
          component={canCreateBooking ? Link : 'button'}
          href={
            canCreateBooking
              ? '/front-office/room-booking/create-new'
              : undefined
          }
          variant="contained"
          startIcon={<AddIcon />}
          sx={{ borderRadius: 2, textTransform: 'none' }}
          disabled={!canCreateBooking}
        >
          New Booking
        </Button>
      </Box>

      {next7Days.map((date, index) => {
        const {
          availableGrouped,
          checkedInGrouped,
          confirmedGrouped,
          blockedGrouped,
        } = getDayWiseData(date);

        const availableCount = Object.values(availableGrouped).flat().length;
        const checkedInCount = Object.values(checkedInGrouped).flat().length;
        const confirmedCount = Object.values(confirmedGrouped).flat().length;
        const blockedCount = Object.values(blockedGrouped).flat().length;

        return (
          <motion.div
            key={index}
            transition={{ duration: 0.2 }}
            style={{ marginBottom: 8 }}
          >
            <Accordion
              expanded={expandedIndex === index}
              onChange={handleAccordionChange(index)}
              disableGutters
              sx={{
                p: 1,
                borderRadius: 3,
                bgcolor: '#fdfff3ff',
                border: 'none',
                overflow: 'hidden',
              }}
            >
              <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                <Box
                  sx={{
                    display: 'flex',
                    flexDirection: { xs: 'column', sm: 'row' },
                    alignItems: { xs: 'flex-start', sm: 'center' },
                    width: '100%',
                    gap: 1,
                  }}
                >
                  <Typography
                    sx={{ fontWeight: 600, flex: { xs: 'none', sm: 1 } }}
                  >
                    📆 {formatDate(date)}
                  </Typography>

                  <Box
                    sx={{
                      display: 'flex',
                      flexDirection: 'row',
                      flexWrap: 'wrap',
                      alignItems: 'center',
                      gap: 1,
                    }}
                  >
                    <Typography
                      variant="body2"
                      color="green"
                      sx={{ fontWeight: 500, mr: { xs: 0, sm: 4 } }}
                    >
                      Available ({availableCount})
                    </Typography>

                    <Typography
                      variant="body2"
                      color="#0284c7"
                      sx={{ fontWeight: 500, mr: { xs: 0, sm: 4 } }}
                    >
                      Checked In ({checkedInCount})
                    </Typography>

                    <Typography
                      variant="body2"
                      color="purple"
                      sx={{ fontWeight: 500, mr: { xs: 0, sm: 4 } }}
                    >
                      Confirmed ({confirmedCount})
                    </Typography>

                    <Typography
                      variant="body2"
                      color="orange"
                      sx={{ fontWeight: 500 }}
                    >
                      Blocked ({blockedCount})
                    </Typography>
                  </Box>
                </Box>
              </AccordionSummary>

              <AccordionDetails>
                <Grid container spacing={2}>
                  {[
                    {
                      title: `Available`,
                      count: availableCount,
                      data: availableGrouped,
                      color: '#22c55e',
                      bg: '#f0fdf4',
                      chipBg: '#bbf7d0',
                    },
                    {
                      title: `Checked In`,
                      count: checkedInCount,
                      data: checkedInGrouped,
                      color: '#0ea5e9',
                      bg: '#e0f2fe',
                      chipBg: '#bae6fd',
                    },
                    {
                      title: `Confirmed`,
                      count: confirmedCount,
                      data: confirmedGrouped,
                      color: 'purple',
                      bg: '#ffccfdff',
                      chipBg: '#ffb0ecff',
                    },
                    {
                      title: `Blocked`,
                      count: blockedCount,
                      data: blockedGrouped,
                      color: 'orange',
                      bg: '#fff7e6',
                      chipBg: '#ffe0b3',
                    },
                  ].map((col, idx) => (
                    <Grid key={idx} size={{ xs: 12, md: 3 }}>
                      <Box
                        component={canNavigateToBookings ? Link : 'div'}
                        {...(canNavigateToBookings
                          ? {
                              href: !col.title.startsWith('Available')
                                ? `/front-office/room-booking?bookingStatus=${col.title}&date=${date.toISOString().split('T')[0]}`
                                : '/front-office/room-booking',
                            }
                          : {})}
                        sx={{
                          display: 'block',
                          height: '100%',
                          color: 'inherit',
                          textDecoration: 'none',
                          cursor: canNavigateToBookings ? 'pointer' : 'default',
                        }}
                      >
                        <Paper
                          component={motion.div}
                          whileHover={
                            canNavigateToBookings ? { scale: 1.01 } : undefined
                          }
                          sx={{
                            p: 2,
                            display: 'flex',
                            flexDirection: 'column',
                            flex: 1,
                            borderLeft: `4px solid ${col.color}`,
                            bgcolor: col.bg,
                            borderRadius: 2,
                            height: '100%',
                          }}
                        >
                          <Typography variant="subtitle1" fontWeight={600}>
                            {col.title} ({col.count})
                          </Typography>
                          {Object.entries(col.data).map(([cat, rooms]) => (
                            <Box key={cat} mt={1}>
                              <Typography variant="body2" fontWeight={600}>
                                {cat}
                              </Typography>
                              <Box
                                sx={{
                                  display: 'flex',
                                  flexWrap: 'wrap',
                                  gap: 0.5,
                                }}
                              >
                                {rooms.map((room) => (
                                  <Chip
                                    key={room.room_no}
                                    label={room.room_no}
                                    size="small"
                                    component="div"
                                    sx={{
                                      bgcolor: col.chipBg,
                                      cursor: canNavigateToBookings
                                        ? 'pointer'
                                        : 'default',
                                      '&:hover': {
                                        opacity: canNavigateToBookings
                                          ? 0.8
                                          : 1,
                                      },
                                    }}
                                  />
                                ))}
                              </Box>
                            </Box>
                          ))}
                        </Paper>
                      </Box>
                    </Grid>
                  ))}
                </Grid>
              </AccordionDetails>
            </Accordion>
          </motion.div>
        );
      })}
    </Box>
  );
};

export default RoomGridLayout;
