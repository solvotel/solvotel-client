'use client';
import { Footer, Header, Loader } from '@/component/common';
import AccountBlocked from '@/component/common/AccountBlocked';
import { useAuth } from '@/context';
import { GetSingleData, GetSingleUser } from '@/utils/ApiFunctions';
import { evaluateSubscriptionAccess } from '@/utils/SubscriptionAccess';
import { Box, Button, Typography } from '@mui/material';
import NotificationsActiveIcon from '@mui/icons-material/NotificationsActive';
import HeadsetMicIcon from '@mui/icons-material/HeadsetMic';
import { BASEURL, fetcher } from '@/config/MainApi';
import useSWR from 'swr';
import { GetCustomDate } from '@/utils/DateFetcher';
import { parseCookies } from 'nookies';
import { useEffect } from 'react';
import Link from 'next/link';

const Layout = ({ children }) => {
  const { auth } = useAuth();
  const isPosUser = auth?.user?.role?.name === 'pos-user';
  const entityId = isPosUser ? auth?.user?.pos_outlet_id : auth?.user?.hotel_id;
  const entityType = isPosUser ? 'POS outlet' : 'hotel';
  const entityEndpoint = isPosUser ? 'pos-outlets' : 'hotels';

  // check authenticated
  useEffect(() => {
    const { user } = parseCookies();
    const parsedUser = JSON.parse(user || 'null');
    console.log('parsedUser', parsedUser);
    // if (parsedUser?.role.name === 'Admin') {
    //   router.push('/admin/dashboard');
    // }
  }, []);

  const data = GetSingleData({
    endPoint: entityEndpoint,
    auth: auth,
    id: entityId,
  });

  const user = GetSingleUser({
    endPoint: 'users',
    auth: auth,
    id: auth?.user?.id,
  });

  const relationId = data?.documentId || data?.id;
  const relationField = isPosUser ? 'pos_outlet' : 'hotel';
  const subscriptionEndpoint = isPosUser
    ? 'pos-subscriptions'
    : 'hotel-subscriptions';
  const subscriptionsUrl = relationId
    ? `${BASEURL}/${subscriptionEndpoint}?filters[${relationField}][${data?.documentId ? 'documentId' : 'id'}][$eq]=${encodeURIComponent(relationId)}&sort=expiry_date:DESC&pagination[pageSize]=100`
    : null;
  const { data: subscriptions } = useSWR(subscriptionsUrl, fetcher, {
    revalidateOnFocus: true,
    refreshInterval: 500,
  });

  if (!data || !user || !subscriptions) {
    return <Loader />;
  }

  if (data?.blocked || user?.blocked || !user?.confirmed) {
    return <AccountBlocked />;
  }

  const subscriptionAccess = evaluateSubscriptionAccess(subscriptions);
  if (!subscriptionAccess.active) {
    return (
      <AccountBlocked
        subscriptionAccess={subscriptionAccess}
        entityType={entityType}
      />
    );
  }

  return (
    <>
      <Header />
      {subscriptionAccess.daysUntilExpiry <= 7 && (
        <Box
          role="alert"
          sx={{
            display: 'flex',
            flexDirection: 'row',
            alignItems: 'center',
            gap: { xs: 1, sm: 2 },
            mx: { xs: 1, sm: 2 },
            my: { xs: 1, sm: 1.5 },
            px: { xs: 1.25, sm: 2 },
            py: { xs: 1, sm: 1.5 },
            border: '1px solid #efd56f',
            borderRadius: 2,
            bgcolor: '#fff8d9',
            color: '#171b36',
            boxShadow: '0 2px 8px rgba(28, 35, 54, 0.08)',
          }}
        >
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
              color: '#e5a900',
              pr: { xs: 1, sm: 2 },
              borderRight: '1px solid #b7a56c',
            }}
          >
            <NotificationsActiveIcon sx={{ fontSize: { xs: 20, sm: 34 } }} />
          </Box>

          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography
              sx={{
                fontSize: { xs: 10, sm: 16, md: 18 },
                fontWeight: 700,
                lineHeight: 1.2,
                mb: 0.25,
              }}
            >
              Subscription Expiry Reminder
            </Typography>
            <Typography
              sx={{
                fontSize: { xs: 7.5, sm: 13, md: 14 },
                lineHeight: 1.35,
              }}
            >
              Your {entityType} subscription expires on{' '}
              <Box component="strong" sx={{ fontWeight: 700 }}>
                {GetCustomDate(subscriptionAccess.subscription.expiry_date)}.
              </Box>{' '}
              Renew your plan before then to avoid losing access.
            </Typography>
          </Box>

          <Box
            sx={{
              flexShrink: 0,
              pl: { xs: 1, sm: 2 },
              borderLeft: '1px solid #b7a56c',
            }}
          >
            <Button
              component={Link}
              href="/contact"
              variant="contained"
              startIcon={
                <HeadsetMicIcon sx={{ fontSize: { xs: '16px', sm: '20px' } }} />
              }
              sx={{
                minWidth: 0,
                px: { xs: 1, sm: 1.75 },
                py: { xs: 0.5, sm: 0.75 },
                borderRadius: 1.5,
                bgcolor: '#1554d1',
                fontSize: { xs: 10, sm: 13 },
                fontWeight: 600,
                textTransform: 'none',
                whiteSpace: 'nowrap',
                '&:hover': { bgcolor: '#1046b5' },
              }}
            >
              Contact Us
            </Button>
          </Box>
        </Box>
      )}
      <Box sx={{ minHeight: '83vh' }}>{children}</Box>
      <Footer />
    </>
  );
};

export default Layout;
