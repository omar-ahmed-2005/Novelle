import BrandAnimation from "../../components/Home/BrandAnimation/BrandAnimation";
import Categories from "../../components/Home/Categories/Categories";
import HomeSections from "../../components/Home/HomeSections/HomeSections";
import HomeBanner from "../../components/Home/HomeBanner/HomeBanner";
import BestSellers from "../../components/Home/BestSellers/BestSellers";
import NewArrivals from "../../components/Home/NewArrivals/NewArrivals";
import PromoBanner from "../../components/Home/PromoBanner/PromoBanner";
import WhyChooseUs from "../../components/Home/WhyChooseUs/WhyChooseUs";
import Testimonials from "../../components/Home/Testimonials/Testimonials";
import Newsletter from "../../components/Home/Newsletter/Newsletter";

function Home() {
  return (
    <>
      <BrandAnimation />
      <HomeBanner />
      <Categories />
      <HomeSections />
      <BestSellers />
      <NewArrivals />
      <PromoBanner />
      <WhyChooseUs />
      <Testimonials />
      <Newsletter />
    </>
  );
}

export default Home;