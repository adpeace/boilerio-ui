import React, { useState, useEffect, useCallback } from 'react';

import { Container, BottomNavigation, BottomNavigationAction } from '@material-ui/core';
import { makeStyles } from '@material-ui/core/styles';

import ScheduleIcon from '@material-ui/icons/Schedule';
import HomeIcon from '@material-ui/icons/Home';

import { getSummary } from './api/boilerio';

import ZoneCard from './ZoneCard';
import Schedule from './Schedule';
import SensorsCard from './Sensors';

export function Overview(props) {
    const classes = makeStyles(theme => ({
        title: {
            flexGrow: 1,
        },
        bottomnav: {
            top: 'auto',
            bottom: 0,
            position: 'fixed',
            width: '100%',
            boxShadow: theme.shadows[3]
        },
        container: {
            paddingBottom: 80,
        }
    }))();

    const [activeTab, setActiveTab] = useState(0);
    const changeTab = (ev, newTab) => { setActiveTab(newTab) };

    const [zones, setZones] = useState([]);
    const [summaryVersion, setSummaryVersion] = useState(0);
    const refreshSummary = useCallback(() => {
        setSummaryVersion(version => version + 1);
    }, []);
    const [isError, setIsError] = useState(false);

    useEffect(() => {
        const controller = new AbortController();
        setIsError(false);
        async function fetchData() {
            try {
                const summary = await getSummary(controller.signal);
                if (!controller.signal.aborted) setZones(summary.zones);
            } catch (error) {
                if (!controller.signal.aborted) setIsError(true);
            }
        }
        fetchData();
        return () => controller.abort();
    }, [props.refresh, summaryVersion]);

    const zonecards = zones.map((z) =>
        <ZoneCard
            key={"zone_" + z.zone_id}
            name={z.name} zoneId={z.zone_id}
            temp={z.reported_state.current_temp
                ? Math.round(z.reported_state.current_temp * 10) / 10
                : null}
            target={z.target}
            timeToTarget={z.reported_state.time_to_target}
            boilerState={z.reported_state.state}
            targetOverride={z.target_override}
            reload={props.reload} />
    );
    const scheduleCards = zones.map((z) =>
        <Schedule
            key={"schedule_" + z.zone_id}
            zoneId={z.zone_id}
            name={z.name}
            onChanged={refreshSummary}
            refreshVersion={props.refresh}
        />
    );

    return (
        <>
            <Container maxWidth="sm" className={classes.container}>
                {activeTab === 0 ? zonecards : null }
                {activeTab === 1 ? scheduleCards : null }

                {activeTab === 0 ? <SensorsCard refresh={props.refresh} /> : null }
            </Container>
            <BottomNavigation value={activeTab}
                showLabels onChange={changeTab}
                className={classes.bottomnav}>
                <BottomNavigationAction label="Now" value={0} icon={<HomeIcon />} />
                <BottomNavigationAction label="Schedule" value={1}icon={<ScheduleIcon />} />
            </BottomNavigation>

            {isError && <div>Sorry, something went wrong...</div>}
        </>
    );
}
