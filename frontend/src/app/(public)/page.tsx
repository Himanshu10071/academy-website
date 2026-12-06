import Image from "next/image";

import { CourseCard, DemoCard } from "../../components/course/CatalogCards";
import { PlayDemo } from "../../components/player/PlayDemo";
import { Arrow } from "../../components/ui/Arrow";
import { listCourses, listDemos } from "../../lib/api/catalog";
import { formatDuration } from "../../lib/catalog-format";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [courses, demos] = await Promise.allSettled([listCourses(), listDemos()]);
  const featuredDemo = demos.status === "fulfilled" ? demos.value[0] : undefined;

  return <main id="main-content" tabIndex={-1}>
    <section className="public-wrap public-hero" aria-labelledby="hero-title">
      <div className="hero-copy">
        <h1 id="hero-title">Recorded courses.<br /><em>Learn at your pace.</em></h1>
        <p>Study with Prince Academy. Buy a course once and come back to its video lessons whenever you need them.</p>
        <div className="actions hero-actions">
          <a className="button button-primary" href="#courses">Browse courses <Arrow direction="down" /></a>
          {featuredDemo && <a className="public-text-link" href="#demos">Explore free demos <Arrow /></a>}
        </div>
      </div>
      <div className="hero-feature">
        <div className="hero-image">
          <Image src="/study-session.webp" alt="" fill preload unoptimized sizes="(max-width: 800px) 100vw, 48vw" />
        </div>
        {featuredDemo && <div className="feature-demo">
          <PlayDemo id={featuredDemo.id} name={featuredDemo.name} thumbnailUrl={featuredDemo.thumbnailUrl} featured />
          <div>
            <p>Free demo{featuredDemo.duration !== null ? ` · ${formatDuration(featuredDemo.duration)}` : ""}</p>
            <h2>{featuredDemo.name}</h2>
          </div>
        </div>}
      </div>
    </section>
    <section id="courses" className="public-wrap catalog-section" aria-labelledby="courses-title">
      <div className="catalog-intro">
        <h2 id="courses-title">Courses</h2>
        <p>Explore the teachers, topics, and lessons before you enroll.</p>
      </div>
      {courses.status === "rejected" ? <p className="public-notice">Courses are temporarily unavailable. Please check back shortly.</p>
        : courses.value.length === 0 ? <p className="public-notice">Courses are coming soon.</p>
          : <div className="course-directory">{courses.value.map((course) => <CourseCard key={course.id} course={course} />)}</div>}
    </section>
    <section id="demos" className="demo-band" aria-labelledby="demos-title">
      <div className="public-wrap catalog-section">
        <div className="catalog-intro">
          <h2 id="demos-title">Free demos</h2>
          <p>Watch a sample lecture. No account needed.</p>
        </div>
        {demos.status === "rejected" ? <p className="public-notice">Demo lectures are temporarily unavailable. Please check back shortly.</p>
          : demos.value.length === 0 ? <p className="public-notice">Free demos are coming soon.</p>
            : <div className="demo-grid">{demos.value.map((demo) => <DemoCard key={demo.id} demo={demo} />)}</div>}
      </div>
    </section>
  </main>;
}
