import React from 'react';

import Navigation from './Navigation';
import Home from './Home';
import MissionAndVision from './MissionAndVision';
import Footer from './Footer';

const Landing = () => {

    return (
        <React.Fragment>

            <div className="landing">
                <Navigation />
                <Home />
            </div>

            <MissionAndVision />
            <Footer />

        </React.Fragment>
    )
}

export default Landing;
